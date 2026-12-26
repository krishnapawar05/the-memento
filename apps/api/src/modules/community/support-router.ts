import { randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { found } from "../../http/errors.js";
import { getActiveSession, requireAuth, requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { createRateLimit } from "../auth/rate-limit.js";
import { clientIp, emailSchema } from "../auth/security.js";

export const supportRouter = Router();
export const supportManagement = Router();

supportManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const contactLimit = createRateLimit({ windowMs: 15 * 60_000, max: 10, keyPrefix: "contact" });

function ticketNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `TKT-${stamp}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

supportRouter.get("/faqs", async (_request, response) => {
  const items = await db.faqItem.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  response.json({ items });
});

supportRouter.post("/contact-enquiries", contactLimit, async (request, response) => {
  const session = await getActiveSession(request);
  const data = z
    .object({
      name: z.string().trim().min(2).max(120),
      email: emailSchema,
      phone: z.string().trim().max(24).optional(),
      topic: z.string().trim().min(2).max(80),
      message: z.string().trim().min(5).max(2000),
      bulk: z.object({
        product: z.string().trim().min(2).max(100),
        quantity: z.number().int().positive().safe(),
        eventDate: z.string().date(),
      }).strict().optional(),
    })
    .strict()
    .parse(request.body);

  const created = await db.contactEnquiry.create({
    data: {
      userId: session?.actorId ?? null,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      topic: data.bulk ? "Wedding and bulk quote" : data.topic,
      message: data.bulk
        ? [data.bulk.product, "Quantity " + data.bulk.quantity, "Event date " + data.bulk.eventDate, data.message].join("\n")
        : data.message,
      status: "OPEN",
    },
    select: { id: true, status: true, createdAt: true },
  });
  response.status(201).json(created);
});

supportRouter.get("/support-tickets", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const items = await db.supportTicket.findMany({
    where: { userId: session.actorId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { messages: true } } },
  });
  response.json({ items });
});

supportRouter.post("/support-tickets", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const data = z
    .object({
      category: z.enum(["GENERAL", "ORDER_COMPLAINT", "BOOKING_ENQUIRY", "CUSTOMISATION"]).default("GENERAL"),
      orderId: uuidSchema.nullable().optional(),
      bookingId: uuidSchema.nullable().optional(),
      subject: z.string().trim().min(3).max(140),
      message: z.string().trim().min(5).max(2000),
    })
    .strict()
    .parse(request.body);

  if (data.orderId) {
    found(await db.order.findFirst({ where: { id: data.orderId, userId: session.actorId } }), "Order not found.");
  }
  if (data.bookingId) {
    found(await db.booking.findFirst({ where: { id: data.bookingId, userId: session.actorId } }), "Booking not found.");
  }

  const created = await db.supportTicket.create({
    data: {
      ticketNumber: ticketNumber(),
      userId: session.actorId,
      category: data.category,
      orderId: data.orderId ?? null,
      bookingId: data.bookingId ?? null,
      subject: data.subject,
      status: "OPEN",
      messages: { create: { senderId: session.actorId, senderRole: "CUSTOMER", body: data.message } },
    },
    include: { messages: true },
  });
  response.status(201).json(created);
});

supportRouter.get("/support-tickets/:id", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const ticket = found(
    await db.supportTicket.findFirst({
      where: { id: uuidSchema.parse(request.params.id), userId: session.actorId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    }),
    "Support ticket not found.",
  );
  response.json(ticket);
});

supportRouter.post("/support-tickets/:id/messages", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const ticketId = uuidSchema.parse(request.params.id);
  const { body } = z.object({ body: z.string().trim().min(2).max(2000) }).strict().parse(request.body);

  found(await db.supportTicket.findFirst({ where: { id: ticketId, userId: session.actorId } }), "Support ticket not found.");
  const msg = await db.ticketMessage.create({
    data: { ticketId, senderId: session.actorId, senderRole: "CUSTOMER", body },
  });
  response.status(201).json(msg);
});

// --- Admin Support ---
supportManagement.get("/contact-enquiries", async (request, response) => {
  await requirePermission(request, "support.manage");
  const items = await db.contactEnquiry.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  response.json({ items });
});

supportManagement.get("/support-tickets", async (request, response) => {
  await requirePermission(request, "support.manage");
  const items = await db.supportTicket.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { messages: true } });
  response.json({ items });
});

supportManagement.post("/support-tickets/:id/reply", async (request, response) => {
  const actor = await requirePermission(request, "support.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const ticketId = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      body: z.string().trim().min(2).max(2000),
      status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).default("IN_PROGRESS"),
    })
    .strict()
    .parse(request.body);

  const result = await db.$transaction(async (tx) => {
    const before = found(await tx.supportTicket.findUnique({ where: { id: ticketId } }), "Ticket not found.");
    await tx.ticketMessage.create({ data: { ticketId, senderId: actor.actorId, senderRole: "STAFF", body: data.body } });
    const next = await tx.supportTicket.update({ where: { id: ticketId }, data: { status: data.status } });
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "reply_ticket", module: "support-tickets", entityId: ticketId, approvalStatus: null, reason: `Replied & set status to ${data.status}`, requestId: randomUUID() },
      { status: before.status },
      { status: next.status },
    );
    return next;
  });

  response.json(result);
});
