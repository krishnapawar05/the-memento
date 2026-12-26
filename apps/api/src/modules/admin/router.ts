import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { ROLE_CODES } from "../auth/roles.js";
import { clientIp } from "../auth/security.js";

export const adminPublicRouter = Router();
export const adminConsoleRouter = Router();

adminConsoleRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(300);
const pubSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
const SETTINGS_AUDIT_ID = "00000000-0000-0000-0000-000000000011";

async function ensureWebsiteSetting() {
  const existing = await db.websiteSetting.findUnique({ where: { id: "default" } });
  if (existing) return existing;
  return db.websiteSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", brandName: "THE MEMENTO", currency: "INR", taxRateBps: 1200, isFixture: true },
  });
}

// --- Public CMS endpoints so Admin changes reflect on the storefront ---
adminPublicRouter.get("/site-content", async (_request, response) => {
  const items = await db.siteContentBlock.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ section: "asc" }, { key: "asc" }],
    select: { key: true, section: true, heading: true, subheading: true, body: true, ctaLabel: true, ctaHref: true },
  });
  response.json({ items });
});

adminPublicRouter.get("/banners", async (_request, response) => {
  const now = new Date();
  const items = await db.siteBanner.findMany({
    where: {
      status: "PUBLISHED",
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, headline: true, description: true, ctaLabel: true, ctaHref: true, placement: true },
  });
  response.json({ items });
});

adminPublicRouter.get("/site-settings", async (_request, response) => {
  const s = await ensureWebsiteSetting();
  response.json({
    brandName: s.brandName,
    supportEmail: s.supportEmail,
    supportPhone: s.supportPhone,
    whatsappNumber: s.whatsappNumber,
    studioAddress: s.studioAddress,
    businessHours: s.businessHours,
    currency: s.currency,
    announcement: s.announcement,
    isFixture: s.isFixture,
  });
});

// --- Dashboard Overview (all 15 PRD metrics, 100% real DB aggregates) ---
adminConsoleRouter.get("/dashboard/summary", async (request, response) => {
  const actor = await requirePermission(request, "photography.manage");
  const now = new Date();

  const [
    totalCustomers,
    totalOrders,
    pendingOrders,
    completedOrders,
    revenueAgg,
    totalBookings,
    pendingBookings,
    totalProducts,
    inventories,
    activeOffers,
    coinIssuedAgg,
    coinRedeemedAgg,
    aiGenerations,
    customerFeedback,
    capturedAgg,
    refundAgg,
  ] = await Promise.all([
    db.user.count({ where: { roles: { some: { role: { code: ROLE_CODES.CUSTOMER } } } } }),
    db.order.count(),
    db.order.count({ where: { orderStatus: { in: ["PENDING_CONFIRMATION", "CONFIRMED", "IN_PRODUCTION"] } } }),
    db.order.count({ where: { orderStatus: "DELIVERED" } }),
    db.order.aggregate({ where: { paymentStatus: "PAID" }, _sum: { totalMinor: true } }),
    db.booking.count(),
    db.booking.count({ where: { bookingStatus: { in: ["PENDING_HOLD", "PENDING_APPROVAL"] } } }),
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
    db.inventory.findMany({ select: { onHand: true, reserved: true, reorderPoint: true } }),
    db.offer.count({ where: { active: true, startsAt: { lte: now }, endsAt: { gt: now } } }),
    db.coinTransaction.aggregate({ where: { direction: "CREDIT", type: { not: "REVERSE_ORDER" } }, _sum: { amount: true } }),
    db.coinTransaction.aggregate({ where: { type: { in: ["RESERVE_ORDER", "REDEEM_ORDER"] } }, _sum: { amount: true } }),
    db.aiGenerationRequest.count(),
    db.feedback.count(),
    db.payment.aggregate({ where: { status: "CAPTURED" }, _sum: { amountMinor: true }, _count: true }),
    db.refund.aggregate({ where: { status: { in: ["REQUESTED", "PROCESSING", "COMPLETED"] } }, _sum: { amountMinor: true }, _count: true }),
  ]);

  const lowStockProducts = inventories.filter((i) => Math.max(0, i.onHand - i.reserved) <= i.reorderPoint).length;

  response.json({
    actor: { id: actor.actorId, displayName: actor.actorName, roles: actor.roles, permissions: actor.permissions },
    metrics: {
      totalCustomers,
      totalOrders,
      totalRevenueMinor: revenueAgg._sum.totalMinor ?? 0,
      pendingOrders,
      completedOrders,
      totalBookings,
      pendingBookings,
      totalProducts,
      lowStockProducts,
      activeOffers,
      coinsIssued: coinIssuedAgg._sum.amount ?? 0,
      coinsRedeemed: coinRedeemedAgg._sum.amount ?? 0,
      aiGenerations,
      customerFeedback,
      paymentReports: {
        capturedCount: capturedAgg._count,
        capturedTotalMinor: capturedAgg._sum.amountMinor ?? 0,
        refundCount: refundAgg._count,
        refundTotalMinor: refundAgg._sum.amountMinor ?? 0,
      },
    },
  });
});

// --- Real Reports & Analytics ---
adminConsoleRouter.get("/analytics/summary", async (request, response) => {
  await requirePermission(request, "payments.read");
  const [ordersByStatus, bookingsByStatus, topProducts, feedbackByStatus, recentCoins] = await Promise.all([
    db.order.groupBy({ by: ["orderStatus"], _count: true, _sum: { totalMinor: true } }),
    db.booking.groupBy({ by: ["bookingStatus"], _count: true }),
    db.orderItem.groupBy({
      by: ["productName"],
      _sum: { quantity: true, lineSubtotalMinor: true },
      orderBy: { _sum: { lineSubtotalMinor: "desc" } },
      take: 6,
    }),
    db.feedback.groupBy({ by: ["status"], _count: true }),
    db.coinTransaction.groupBy({ by: ["type"], _sum: { amount: true }, _count: true }),
  ]);

  response.json({
    ordersByStatus: ordersByStatus.map((r) => ({ status: r.orderStatus, count: r._count, totalMinor: r._sum.totalMinor ?? 0 })),
    bookingsByStatus: bookingsByStatus.map((r) => ({ status: r.bookingStatus, count: r._count })),
    topProducts: topProducts.map((r) => ({ name: r.productName, quantity: r._sum.quantity ?? 0, revenueMinor: r._sum.lineSubtotalMinor ?? 0 })),
    feedbackByStatus: feedbackByStatus.map((r) => ({ status: r.status, count: r._count })),
    coinsByType: recentCoins.map((r) => ({ type: r.type, count: r._count, amount: r._sum.amount ?? 0 })),
  });
});

// --- Customer Management ---
adminConsoleRouter.get("/customers", async (request, response) => {
  await requirePermission(request, "customers.read");
  const q = typeof request.query.q === "string" ? request.query.q.trim() : "";
  const page = z.coerce.number().int().min(1).max(1000).default(1).parse(request.query.page);
  const limit = 20;

  const where = {
    roles: { some: { role: { code: ROLE_CODES.CUSTOMER } } },
    ...(q ? { OR: [{ displayName: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [total, items] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        displayName: true,
        email: true,
        phone: true,
        active: true,
        loyaltyTier: true,
        emailVerifiedAt: true,
        createdAt: true,
        coinWallet: { select: { balance: true } },
        _count: { select: { orders: true, bookings: true } },
      },
    }),
  ]);
  response.json({ total, page, limit, items });
});

adminConsoleRouter.patch("/customers/:id", async (request, response) => {
  const actor = await requirePermission(request, "customers.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const targetId = uuidSchema.parse(request.params.id);
  const data = z.object({ active: z.boolean(), reason: reasonSchema }).strict().parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const target = found(
      await tx.user.findUnique({ where: { id: targetId }, include: { roles: { include: { role: true } } } }),
      "Customer not found.",
    );
    const roles = target.roles.map((r) => r.role.code);
    if (roles.includes(ROLE_CODES.SUPER_ADMIN) || roles.includes(ROLE_CODES.ADMIN)) {
      throw new ApiError(403, "STAFF_PROTECTED", "Staff accounts cannot be modified from Customer Management.");
    }
    const next = await tx.user.update({ where: { id: targetId }, data: { active: data.active }, select: { id: true, email: true, displayName: true, active: true } });
    if (!data.active) {
      await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: data.active ? "activate_customer" : "deactivate_customer", module: "customers", entityId: targetId, approvalStatus: null, reason: data.reason, requestId: randomUUID() },
      { active: target.active },
      { active: next.active },
    );
    return next;
  });
  response.json(updated);
});

// --- Reviews list for moderation ---
adminConsoleRouter.get("/reviews", async (request, response) => {
  await requirePermission(request, "feedback.moderate");
  const [productReviews, serviceReviews] = await Promise.all([
    db.productReview.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { product: { select: { name: true } } } }),
    db.serviceReview.findMany({ orderBy: { id: "desc" }, take: 40, include: { service: { select: { title: true } } } }),
  ]);
  response.json({ productReviews, serviceReviews });
});

// --- FAQ Management ---
adminConsoleRouter.get("/faqs", async (request, response) => {
  await requirePermission(request, "content.edit");
  const items = await db.faqItem.findMany({ orderBy: [{ position: "asc" }, { id: "asc" }] });
  response.json({ items });
});

adminConsoleRouter.post("/faqs", async (request, response) => {
  const actor = await requirePermission(request, "content.edit");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      category: z.string().trim().min(2).max(60),
      question: z.string().trim().min(5).max(240),
      answer: z.string().trim().min(5).max(2000),
      position: z.number().int().min(0).max(1000).default(0),
      status: pubSchema.default("PUBLISHED"),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, ...fields } = data;
  const created = await db.$transaction(async (tx) => {
    const row = await tx.faqItem.create({ data: fields });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "create_faq", module: "faqs", entityId: row.id, approvalStatus: null, reason, requestId: randomUUID() }, null, row);
    return row;
  });
  response.status(201).json(created);
});

adminConsoleRouter.patch("/faqs/:id", async (request, response) => {
  const actor = await requirePermission(request, "content.edit");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      category: z.string().trim().min(2).max(60).optional(),
      question: z.string().trim().min(5).max(240).optional(),
      answer: z.string().trim().min(5).max(2000).optional(),
      position: z.number().int().min(0).max(1000).optional(),
      status: pubSchema.optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, ...patch } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.faqItem.findUnique({ where: { id } }), "FAQ not found.");
    const row = await tx.faqItem.update({ where: { id }, data: patch });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_faq", module: "faqs", entityId: id, approvalStatus: null, reason, requestId: randomUUID() }, before, row);
    return row;
  });
  response.json(updated);
});

// --- Contact Enquiry status update ---
adminConsoleRouter.patch("/contact-enquiries/:id", async (request, response) => {
  const actor = await requirePermission(request, "support.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z.object({ status: z.enum(["OPEN", "IN_REVIEW", "CLOSED"]), reason: reasonSchema }).strict().parse(request.body);
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.contactEnquiry.findUnique({ where: { id } }), "Enquiry not found.");
    const next = await tx.contactEnquiry.update({ where: { id }, data: { status: data.status } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_enquiry_status", module: "contact-enquiries", entityId: id, approvalStatus: null, reason: data.reason, requestId: randomUUID() }, { status: before.status }, { status: next.status });
    return next;
  });
  response.json(updated);
});

// --- Homepage Content Management ---
adminConsoleRouter.get("/content", async (request, response) => {
  await requirePermission(request, "content.edit");
  const items = await db.siteContentBlock.findMany({ orderBy: [{ section: "asc" }, { key: "asc" }] });
  response.json({ items });
});

adminConsoleRouter.post("/content", async (request, response) => {
  const actor = await requirePermission(request, "content.edit");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      key: z.string().regex(/^[a-z0-9_-]+$/).min(2).max(60),
      section: z.string().trim().min(2).max(60),
      heading: z.string().trim().min(2).max(160),
      subheading: z.string().trim().max(300).default(""),
      body: z.string().trim().max(4000).default(""),
      ctaLabel: z.string().trim().max(60).nullable().optional(),
      ctaHref: z.string().trim().max(200).nullable().optional(),
      status: pubSchema.default("PUBLISHED"),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, ...fields } = data;
  const saved = await db.$transaction(async (tx) => {
    const before = await tx.siteContentBlock.findUnique({ where: { key: fields.key } });
    const row = await tx.siteContentBlock.upsert({
      where: { key: fields.key },
      update: { ...fields, updatedById: actor.actorId },
      create: { ...fields, updatedById: actor.actorId },
    });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: before ? "update_content" : "create_content", module: "homepage-content", entityId: row.id, approvalStatus: null, reason, requestId: randomUUID() }, before, row);
    return row;
  });
  response.status(201).json(saved);
});

// --- Banner Management ---
adminConsoleRouter.get("/banners", async (request, response) => {
  await requirePermission(request, "content.edit");
  const items = await db.siteBanner.findMany({ orderBy: [{ placement: "asc" }, { position: "asc" }] });
  response.json({ items });
});

adminConsoleRouter.post("/banners", async (request, response) => {
  const actor = await requirePermission(request, "content.edit");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      title: z.string().trim().min(2).max(120),
      headline: z.string().trim().min(2).max(160),
      description: z.string().trim().max(400).default(""),
      ctaLabel: z.string().trim().max(60).nullable().optional(),
      ctaHref: z.string().trim().max(200).nullable().optional(),
      placement: z.enum(["announcement", "hero", "offers"]).default("announcement"),
      position: z.number().int().min(0).max(100).default(0),
      status: pubSchema.default("PUBLISHED"),
      startsAt: z.string().datetime().nullable().optional(),
      endsAt: z.string().datetime().nullable().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, startsAt, endsAt, ...fields } = data;
  const created = await db.$transaction(async (tx) => {
    const row = await tx.siteBanner.create({
      data: {
        ...fields,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
        updatedById: actor.actorId,
      },
    });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "create_banner", module: "banners", entityId: row.id, approvalStatus: null, reason, requestId: randomUUID() }, null, row);
    return row;
  });
  response.status(201).json(created);
});

adminConsoleRouter.patch("/banners/:id", async (request, response) => {
  const actor = await requirePermission(request, "content.edit");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      headline: z.string().trim().min(2).max(160).optional(),
      status: pubSchema.optional(),
      position: z.number().int().min(0).max(100).optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, ...patch } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.siteBanner.findUnique({ where: { id } }), "Banner not found.");
    const row = await tx.siteBanner.update({ where: { id }, data: { ...patch, updatedById: actor.actorId } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_banner", module: "banners", entityId: id, approvalStatus: null, reason, requestId: randomUUID() }, before, row);
    return row;
  });
  response.json(updated);
});

// --- Website Settings ---
adminConsoleRouter.get("/settings", async (request, response) => {
  await requirePermission(request, "settings.operational");
  response.json(await ensureWebsiteSetting());
});

adminConsoleRouter.put("/settings", async (request, response) => {
  const actor = await requirePermission(request, "settings.operational");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      brandName: z.string().trim().min(2).max(80).optional(),
      supportEmail: z.string().email().nullable().optional(),
      supportPhone: z.string().trim().max(32).nullable().optional(),
      whatsappNumber: z.string().trim().max(24).nullable().optional(),
      studioAddress: z.string().trim().max(300).nullable().optional(),
      businessHours: z.string().trim().max(160).nullable().optional(),
      announcement: z.string().trim().max(240).nullable().optional(),
      taxRateBps: z.number().int().min(0).max(5000).optional(),
      currency: z.string().regex(/^[A-Z]{3}$/).optional(),
      isFixture: z.boolean().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  // Changing taxRateBps or currency requires restricted permission (Super Admin only).
  if ((data.taxRateBps !== undefined || data.currency !== undefined) && !actor.permissions.includes("settings.restricted")) {
    throw new ApiError(403, "FORBIDDEN", "Only Super Admin may modify tax rate or currency settings.");
  }

  const { reason, ...patch } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = await ensureWebsiteSetting();
    const row = await tx.websiteSetting.update({ where: { id: "default" }, data: { ...patch, updatedById: actor.actorId } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_settings", module: "website-settings", entityId: SETTINGS_AUDIT_ID, approvalStatus: null, reason, requestId: randomUUID() }, before, row);
    return row;
  });
  response.json(updated);
});

// --- Notification Management ---
adminConsoleRouter.get("/notifications", async (request, response) => {
  await requirePermission(request, "settings.operational");
  const items = await db.notificationRecord.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  response.json({ items, outboundProvidersConfigured: false });
});

adminConsoleRouter.post("/notifications", async (request, response) => {
  const actor = await requirePermission(request, "settings.operational");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      audience: z.enum(["ALL_STAFF", "CUSTOMERS", "OPERATIONS"]).default("ALL_STAFF"),
      channel: z.enum(["IN_APP", "EMAIL_QUEUED", "WHATSAPP_QUEUED"]).default("IN_APP"),
      title: z.string().trim().min(3).max(120),
      message: z.string().trim().min(5).max(1000),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);
  const { reason, ...fields } = data;
  const created = await db.$transaction(async (tx) => {
    const row = await tx.notificationRecord.create({ data: { ...fields, createdBy: actor.actorId } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "create_notification", module: "notifications", entityId: row.id, approvalStatus: null, reason, requestId: randomUUID() }, null, row);
    return row;
  });
  response.status(201).json(created);
});

adminConsoleRouter.patch("/notifications/:id", async (request, response) => {
  const actor = await requirePermission(request, "settings.operational");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z.object({ status: z.enum(["ACTIVE", "ARCHIVED"]), reason: reasonSchema }).strict().parse(request.body);
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.notificationRecord.findUnique({ where: { id } }), "Notification not found.");
    const row = await tx.notificationRecord.update({ where: { id }, data: { status: data.status } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_notification", module: "notifications", entityId: id, approvalStatus: null, reason: data.reason, requestId: randomUUID() }, { status: before.status }, { status: row.status });
    return row;
  });
  response.json(updated);
});
