import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { found } from "../../http/errors.js";
import { requireAuth, requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { awardReviewCoins } from "../rewards/ledger.js";
import { slug } from "../photography/public-router.js";

export const feedbackRouter = Router();
export const feedbackManagement = Router();

feedbackManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();

// Public approved testimonials for homepage.
feedbackRouter.get("/testimonials", async (_request, response) => {
  const [feedbackRows, serviceRows] = await Promise.all([
    db.feedback.findMany({
      where: { status: "APPROVED", kind: "TESTIMONIAL" },
      orderBy: [{ approvedAt: "desc" }, { id: "asc" }],
      take: 6,
      select: { message: true, attribution: true, rating: true },
    }),
    db.serviceReview.findMany({
      where: { approvedAt: { not: null }, hidden: false },
      orderBy: [{ approvedAt: "desc" }, { id: "asc" }],
      take: 6,
      select: { quote: true, attribution: true, rating: true },
    }),
  ]);
  const items = [
    ...feedbackRows.map((f) => ({ quote: f.message, attribution: f.attribution, rating: f.rating })),
    ...serviceRows.map((r) => ({ quote: r.quote, attribution: r.attribution, rating: r.rating })),
  ].slice(0, 6);
  response.json({ items });
});

feedbackRouter.post("/feedback", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const data = z
    .object({
      kind: z.enum(["FEEDBACK", "SUGGESTION", "COMPLAINT", "TESTIMONIAL"]).default("FEEDBACK"),
      rating: z.number().int().min(1).max(5).nullable().optional(),
      subject: z.string().trim().min(2).max(120),
      message: z.string().trim().min(5).max(2000),
      attachmentUploadId: uuidSchema.nullable().optional(),
    })
    .strict()
    .parse(request.body);

  if (data.attachmentUploadId) {
    found(
      await db.customerUpload.findFirst({ where: { id: data.attachmentUploadId, userId: session.actorId, validationStatus: "READY" } }),
      "Uploaded attachment not found.",
    );
  }

  const created = await db.feedback.create({
    data: {
      userId: session.actorId,
      kind: data.kind,
      rating: data.rating ?? null,
      subject: data.subject,
      message: data.message,
      attribution: session.actorName,
      attachmentUploadId: data.attachmentUploadId ?? null,
      status: "PENDING",
    },
  });
  response.status(201).json(created);
});

feedbackRouter.get("/me/feedback", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const items = await db.feedback.findMany({
    where: { userId: session.actorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  response.json({ items });
});

feedbackRouter.post("/reviews/product/:productId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const productId = uuidSchema.parse(request.params.productId);
  found(await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" } }), "Product not found.");
  const data = z
    .object({
      rating: z.number().int().min(1).max(5),
      title: z.string().trim().min(2).max(100),
      quote: z.string().trim().min(5).max(1500),
    })
    .strict()
    .parse(request.body);

  const created = await db.productReview.create({
    data: {
      productId,
      userId: session.actorId,
      rating: data.rating,
      title: data.title,
      quote: data.quote,
      attribution: session.actorName,
      approvedAt: null,
      hidden: false,
    },
  });
  response.status(201).json(created);
});

feedbackRouter.post("/reviews/service/:serviceSlug", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const service = found(
    await db.photographyService.findFirst({ where: { slug: slug.parse(request.params.serviceSlug), status: "PUBLISHED" } }),
    "Photography service not found.",
  );
  const data = z
    .object({
      rating: z.number().int().min(1).max(5),
      quote: z.string().trim().min(5).max(1500),
    })
    .strict()
    .parse(request.body);

  const created = await db.serviceReview.create({
    data: {
      serviceId: service.id,
      rating: data.rating,
      quote: data.quote,
      attribution: session.actorName,
      approvedAt: null,
      hidden: false,
    },
  });
  response.status(201).json(created);
});

// --- Admin Moderation ---
feedbackManagement.get("/feedback", async (request, response) => {
  await requirePermission(request, "feedback.moderate");
  const query = z
    .object({
      status: z.enum(["PENDING", "APPROVED", "REJECTED", "HIDDEN"]).optional(),
      kind: z.enum(["FEEDBACK", "SUGGESTION", "COMPLAINT", "TESTIMONIAL"]).optional(),
    })
    .parse(request.query);
  const items = await db.feedback.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  response.json({ items });
});

feedbackManagement.get("/reviews", async (request, response) => {
  await requirePermission(request, "feedback.moderate");
  const [productReviews, serviceReviews] = await Promise.all([
    db.productReview.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { product: { select: { name: true, slug: true } } },
    }),
    db.serviceReview.findMany({
      orderBy: { id: "desc" },
      take: 50,
      include: { service: { select: { title: true, slug: true } } },
    }),
  ]);
  response.json({ productReviews, serviceReviews });
});

feedbackManagement.post("/feedback/:id/moderate", async (request, response) => {
  const actor = await requirePermission(request, "feedback.moderate");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      status: z.enum(["APPROVED", "REJECTED", "HIDDEN"]),
      staffResponse: z.string().trim().max(1000).optional(),
    })
    .strict()
    .parse(request.body);

  const next = await db.$transaction(async (tx) => {
    const before = found(await tx.feedback.findUnique({ where: { id } }), "Feedback not found.");
    const row = await tx.feedback.update({
      where: { id },
      data: {
        status: data.status,
        staffResponse: data.staffResponse ?? before.staffResponse,
        approvedAt: data.status === "APPROVED" ? new Date() : before.approvedAt,
      },
    });
    if (data.status === "APPROVED" && row.userId) {
      await awardReviewCoins(tx, { userId: row.userId, entityType: "feedback", entityId: row.id, actorId: actor.actorId });
    }
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "moderate_feedback", module: "feedback", entityId: id, approvalStatus: data.status.toLowerCase(), reason: data.staffResponse ?? `Moderated feedback as ${data.status}`, requestId: randomUUID() },
      { status: before.status },
      { status: row.status, staffResponse: row.staffResponse },
    );
    return row;
  });

  response.json(next);
});

feedbackManagement.post("/reviews/:kind/:id/moderate", async (request, response) => {
  const actor = await requirePermission(request, "feedback.moderate");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const kind = z.enum(["product", "service"]).parse(request.params.kind);
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      decision: z.enum(["APPROVE", "REJECT", "HIDE"]),
      staffResponse: z.string().trim().max(1000).optional(),
    })
    .strict()
    .parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const approvedAt = data.decision === "APPROVE" ? new Date() : data.decision === "REJECT" ? null : undefined;
    const hidden = data.decision === "HIDE" || data.decision === "REJECT";
    const row =
      kind === "product"
        ? await tx.productReview.update({
            where: { id },
            data: { ...(approvedAt !== undefined ? { approvedAt } : {}), hidden, ...(data.staffResponse !== undefined ? { staffResponse: data.staffResponse } : {}) },
          })
        : await tx.serviceReview.update({
            where: { id },
            data: { ...(approvedAt !== undefined ? { approvedAt } : {}), hidden, ...(data.staffResponse !== undefined ? { staffResponse: data.staffResponse } : {}) },
          });
    if (kind === "product" && data.decision === "APPROVE" && "userId" in row && row.userId) {
      await awardReviewCoins(tx, { userId: row.userId, entityType: "product_review", entityId: row.id, actorId: actor.actorId });
    }
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: `moderate_${kind}_review`, module: "reviews", entityId: id, approvalStatus: data.decision.toLowerCase(), reason: data.staffResponse ?? `Review ${data.decision}`, requestId: randomUUID() },
      null,
      { decision: data.decision, hidden },
    );
    return row;
  });

  response.json(updated);
});
