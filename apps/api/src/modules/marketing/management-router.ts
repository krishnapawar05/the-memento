import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { getLoyaltyConfig } from "./service.js";

export const marketingManagement = Router();

marketingManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(300);

const offerCreateSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(5).max(500),
    kind: z
      .enum(["GENERAL", "FIRST_ORDER", "FESTIVAL", "FLASH_SALE", "SEASONAL", "PRODUCT", "CATEGORY", "CUSTOMER_SPECIFIC"])
      .default("GENERAL"),
    type: z.enum(["PERCENTAGE", "FLAT"]),
    value: z.number().int().min(1).max(1_000_000),
    minSubtotalMinor: z.number().int().min(0).max(50_000_000).default(0),
    maxDiscountMinor: z.number().int().min(1).max(50_000_000).nullable().optional(),
    firstOrderOnly: z.boolean().default(false),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
    perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
    allowCoinStacking: z.boolean().default(true),
    isFlashSale: z.boolean().default(false),
    bannerHeadline: z.string().trim().max(120).nullable().optional(),
    priority: z.number().int().min(0).max(100).default(0),
    productIds: z.array(uuidSchema).default([]),
    categoryIds: z.array(uuidSchema).default([]),
    customerIds: z.array(uuidSchema).default([]),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    active: z.boolean().default(true),
    fixture: z.boolean().default(false),
    couponCode: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9_-]+$/).optional(),
    reason: reasonSchema,
  })
  .strict()
  .refine((v) => v.type !== "PERCENTAGE" || v.value <= 100, {
    message: "Percentage discount cannot exceed 100%.",
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: "Offer end time must be after start time.",
  });

marketingManagement.get("/offers", async (request, response) => {
  await requirePermission(request, "marketing.manage");
  const items = await db.offer.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { coupons: true, _count: { select: { redemptions: true } } },
  });
  response.json({ items });
});

marketingManagement.post("/offers", async (request, response) => {
  const actor = await requirePermission(request, "marketing.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = offerCreateSchema.parse(request.body);
  const { reason, couponCode, startsAt, endsAt, ...fields } = data;

  const created = await db.$transaction(async (tx) => {
    const offer = await tx.offer.create({
      data: {
        ...fields,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        ...(couponCode ? { coupons: { create: { code: couponCode.toUpperCase(), active: true } } } : {}),
      },
      include: { coupons: true },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "create_offer",
        module: "marketing-offers",
        entityId: offer.id,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      null,
      offer,
    );
    return offer;
  });

  response.status(201).json(created);
});

marketingManagement.patch("/offers/:id", async (request, response) => {
  const actor = await requirePermission(request, "marketing.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      title: z.string().trim().min(3).max(120).optional(),
      active: z.boolean().optional(),
      allowCoinStacking: z.boolean().optional(),
      isFlashSale: z.boolean().optional(),
      minSubtotalMinor: z.number().int().min(0).max(50_000_000).optional(),
      maxDiscountMinor: z.number().int().min(1).max(50_000_000).nullable().optional(),
      usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
      perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
      startsAt: z.string().datetime().optional(),
      endsAt: z.string().datetime().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const { reason, startsAt, endsAt, ...rest } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.offer.findUnique({ where: { id } }), "Offer not found.");
    const next = await tx.offer.update({
      where: { id },
      data: {
        ...rest,
        ...(startsAt ? { startsAt: new Date(startsAt) } : {}),
        ...(endsAt ? { endsAt: new Date(endsAt) } : {}),
      },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_offer",
        module: "marketing-offers",
        entityId: id,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      before,
      next,
    );
    return next;
  });

  response.json(updated);
});

marketingManagement.get("/loyalty/config", async (request, response) => {
  await requirePermission(request, "marketing.manage");
  response.json(await db.$transaction((tx) => getLoyaltyConfig(tx)));
});

marketingManagement.put("/loyalty/config", async (request, response) => {
  const actor = await requirePermission(request, "settings.restricted");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      birthdayRewardCoins: z.number().int().min(0).max(5000).optional(),
      anniversaryRewardCoins: z.number().int().min(0).max(5000).optional(),
      bronzeSpendMinor: z.number().int().min(0).max(100_000_000).optional(),
      goldSpendMinor: z.number().int().min(0).max(100_000_000).optional(),
      heirloomSpendMinor: z.number().int().min(0).max(100_000_000).optional(),
      abandonedCartHours: z.number().int().min(1).max(720).optional(),
      isFixtureDefault: z.boolean().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const { reason, ...patch } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = await getLoyaltyConfig(tx);
    const next = await tx.loyaltyConfig.update({ where: { id: "default" }, data: { ...patch, updatedById: actor.actorId } });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_loyalty_config",
        module: "loyalty-config",
        entityId: "00000000-0000-0000-0000-000000000010",
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      before,
      next,
    );
    return next;
  });

  response.json(updated);
});

marketingManagement.get("/referrals", async (request, response) => {
  await requirePermission(request, "marketing.manage");
  const items = await db.referralRecord.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      referrer: { select: { displayName: true, email: true } },
      referredUser: { select: { displayName: true, email: true } },
    },
  });
  response.json({ items });
});

marketingManagement.get("/marketing/abandoned-carts", async (request, response) => {
  await requirePermission(request, "marketing.manage");
  const config = await db.$transaction((tx) => getLoyaltyConfig(tx));
  const cutoff = new Date(Date.now() - config.abandonedCartHours * 3600_000);
  const carts = await db.cart.findMany({
    where: {
      status: "ACTIVE",
      updatedAt: { lte: cutoff },
      items: { some: {} },
      user: { OR: [{ marketingOptIn: true }, { whatsappOptIn: true }] },
    },
    orderBy: { updatedAt: "asc" },
    take: 50,
    include: {
      user: { select: { id: true, displayName: true, email: true, marketingOptIn: true, whatsappOptIn: true } },
      _count: { select: { items: true } },
    },
  });
  response.json({ abandonedCartHours: config.abandonedCartHours, items: carts });
});
