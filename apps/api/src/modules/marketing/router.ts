import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { getActiveSession, requireAuth, requireCsrf } from "../access/staff-session.js";
import { applyCoinTransaction, getRewardConfig } from "../rewards/ledger.js";
import { computeLoyaltyTier, ensureReferralCode, getLoyaltyConfig } from "./service.js";

export const marketingRouter = Router();

marketingRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

function stringArray(val: unknown): string[] {
  return Array.isArray(val) ? val.filter((x): x is string => typeof x === "string") : [];
}

// Public offers page endpoint — includes serverTime so countdowns never depend on client clock skew.
marketingRouter.get("/offers", async (request, response) => {
  const session = await getActiveSession(request);
  const now = new Date();
  const rows = await db.offer.findMany({
    where: { active: true, endsAt: { gt: now } },
    orderBy: [{ isFlashSale: "desc" }, { priority: "desc" }, { startsAt: "asc" }],
    include: {
      coupons: { where: { active: true }, select: { code: true } },
    },
  });

  const visible = rows.filter((offer) => {
    const customers = stringArray(offer.customerIds);
    if (customers.length === 0) return true;
    return session ? customers.includes(session.actorId) : false;
  });

  response.json({
    serverTime: now.toISOString(),
    items: visible.map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description,
      kind: o.kind,
      type: o.type,
      value: o.value,
      minSubtotalMinor: o.minSubtotalMinor,
      maxDiscountMinor: o.maxDiscountMinor,
      firstOrderOnly: o.firstOrderOnly,
      allowCoinStacking: o.allowCoinStacking,
      isFlashSale: o.isFlashSale,
      bannerHeadline: o.bannerHeadline,
      startsAt: o.startsAt,
      endsAt: o.endsAt,
      live: o.startsAt <= now && o.endsAt > now,
      usageRemaining: o.usageLimit !== null ? Math.max(0, o.usageLimit - o.usedCount) : null,
      couponCodes: o.coupons.map((c) => c.code),
      fixture: o.fixture,
    })),
  });
});

// Data-backed product highlights — ZERO fabricated popularity counts.
marketingRouter.get("/marketing/highlights", async (request, response) => {
  const session = await getActiveSession(request);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);

  const [featured, newArrivals, recentOrderSums] = await Promise.all([
    db.product.findMany({
      where: { status: "PUBLISHED", featured: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        category: { select: { slug: true, name: true } },
        images: { orderBy: { position: "asc" }, take: 1, include: { asset: true } },
        variants: { where: { status: "PUBLISHED" }, take: 1 },
      },
    }),
    db.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        category: { select: { slug: true, name: true } },
        images: { orderBy: { position: "asc" }, take: 1, include: { asset: true } },
        variants: { where: { status: "PUBLISHED" }, take: 1 },
      },
    }),
    db.orderItem.groupBy({
      by: ["productSlug"],
      where: { order: { orderStatus: { not: "CANCELLED" }, createdAt: { gte: thirtyDaysAgo } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 8,
    }),
  ]);

  const mapCard = (p: (typeof featured)[number]) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    category: p.category,
    priceMinor: p.variants[0]?.discountedPriceMinor ?? p.variants[0]?.priceMinor ?? 0,
    currency: p.variants[0]?.currency ?? "INR",
    image: p.images[0]?.asset
      ? {
          stem: p.images[0].asset.stem,
          alt: p.images[0].asset.alt,
          width: p.images[0].asset.width,
          height: p.images[0].asset.height,
          variantWidths: p.images[0].asset.variantWidths,
        }
      : null,
    fixture: p.fixture,
  });

  const trendingSlugs = recentOrderSums.map((row) => row.productSlug);
  const trendingProducts = trendingSlugs.length
    ? await db.product.findMany({
        where: { status: "PUBLISHED", slug: { in: trendingSlugs } },
        include: {
          category: { select: { slug: true, name: true } },
          images: { orderBy: { position: "asc" }, take: 1, include: { asset: true } },
          variants: { where: { status: "PUBLISHED" }, take: 1 },
        },
      })
    : [];

  let recommended: ReturnType<typeof mapCard>[] = [];
  if (session) {
    const recentViews = await db.recentlyViewed.findMany({
      where: { userId: session.actorId },
      orderBy: { viewedAt: "desc" },
      take: 6,
      include: { product: { select: { categoryId: true, id: true } } },
    });
    const catIds = [...new Set(recentViews.map((v) => v.product.categoryId))];
    const viewedIds = recentViews.map((v) => v.product.id);
    if (catIds.length > 0) {
      const recs = await db.product.findMany({
        where: { status: "PUBLISHED", categoryId: { in: catIds }, id: { notIn: viewedIds } },
        take: 4,
        include: {
          category: { select: { slug: true, name: true } },
          images: { orderBy: { position: "asc" }, take: 1, include: { asset: true } },
          variants: { where: { status: "PUBLISHED" }, take: 1 },
        },
      });
      recommended = recs.map(mapCard);
    }
  }

  response.json({
    featured: featured.map(mapCard),
    newArrivals: newArrivals.map(mapCard),
    trending: trendingProducts.map(mapCard),
    bestSellers: trendingProducts.map(mapCard),
    recommended,
  });
});

// --- Referral System ---
marketingRouter.get("/me/referrals", async (request, response) => {
  const session = await requireAuth(request);
  const result = await db.$transaction(async (tx) => {
    const [code, config, sent, received] = await Promise.all([
      ensureReferralCode(tx, session.actorId),
      getRewardConfig(tx),
      tx.referralRecord.findMany({
        where: { referrerId: session.actorId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          rewardCoins: true,
          createdAt: true,
          rewardedAt: true,
          referredUser: { select: { displayName: true } },
        },
      }),
      tx.referralRecord.findUnique({ where: { referredUserId: session.actorId } }),
    ]);
    return { code, config, sent, received };
  });

  response.json({
    referralCode: result.code,
    referralPath: `/register?ref=${result.code}`,
    enabled: result.config.referralEnabled,
    rewardCoins: result.config.referralEarnCoins,
    alreadyReferred: Boolean(result.received),
    history: result.sent,
  });
});

marketingRouter.post("/me/referrals/apply", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const { code } = z.object({ code: z.string().trim().min(4).max(32) }).strict().parse(request.body);
  const normalized = code.toUpperCase();

  const created = await db.$transaction(async (tx) => {
    const existing = await tx.referralRecord.findUnique({ where: { referredUserId: session.actorId } });
    if (existing) {
      throw new ApiError(409, "REFERRAL_ALREADY_APPLIED", "A referral code has already been applied to your account.");
    }
    const priorOrders = await tx.order.count({
      where: { userId: session.actorId, orderStatus: { not: "CANCELLED" } },
    });
    if (priorOrders > 0) {
      throw new ApiError(422, "NOT_NEW_CUSTOMER", "Referral codes can only be applied before your first order.");
    }
    const referrer = found(
      await tx.user.findUnique({ where: { referralCode: normalized }, select: { id: true } }),
      "Referral code not found.",
    );
    if (referrer.id === session.actorId) {
      throw new ApiError(422, "SELF_REFERRAL", "You cannot apply your own referral code.");
    }
    return tx.referralRecord.create({
      data: {
        referrerId: referrer.id,
        referredUserId: session.actorId,
        referralCode: normalized,
        status: "PENDING",
        idempotencyKey: `ref:${session.actorId}`,
      },
      select: { id: true, referralCode: true, status: true, createdAt: true },
    });
  });

  response.status(201).json(created);
});

// --- Loyalty & Milestones ---
marketingRouter.get("/me/loyalty", async (request, response) => {
  const session = await requireAuth(request);
  const result = await db.$transaction(async (tx) => {
    const [user, config, spendAgg, events] = await Promise.all([
      tx.user.findUniqueOrThrow({
        where: { id: session.actorId },
        select: { birthDate: true, anniversaryDate: true, loyaltyTier: true, marketingOptIn: true },
      }),
      getLoyaltyConfig(tx),
      tx.order.aggregate({
        where: { userId: session.actorId, paymentStatus: "PAID" },
        _sum: { totalMinor: true },
      }),
      tx.loyaltyMilestoneEvent.findMany({
        where: { userId: session.actorId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);
    const spendMinor = spendAgg._sum.totalMinor ?? 0;
    const tier = computeLoyaltyTier(spendMinor, config);
    if (tier !== user.loyaltyTier) {
      await tx.user.update({ where: { id: session.actorId }, data: { loyaltyTier: tier } });
    }
    return { user, config, spendMinor, tier, events };
  });

  const year = new Date().getUTCFullYear();
  response.json({
    tier: result.tier,
    verifiedSpendMinor: result.spendMinor,
    thresholds: {
      bronzeSpendMinor: result.config.bronzeSpendMinor,
      goldSpendMinor: result.config.goldSpendMinor,
      heirloomSpendMinor: result.config.heirloomSpendMinor,
    },
    birthdayRewardCoins: result.config.birthdayRewardCoins,
    anniversaryRewardCoins: result.config.anniversaryRewardCoins,
    birthDate: result.user.birthDate ? result.user.birthDate.toISOString().slice(0, 10) : null,
    anniversaryDate: result.user.anniversaryDate ? result.user.anniversaryDate.toISOString().slice(0, 10) : null,
    claimedThisYear: {
      BIRTHDAY: result.events.some((e) => e.kind === "BIRTHDAY" && e.year === year),
      ANNIVERSARY: result.events.some((e) => e.kind === "ANNIVERSARY" && e.year === year),
    },
    marketingOptIn: result.user.marketingOptIn,
    isFixtureDefault: result.config.isFixtureDefault,
    events: result.events,
  });
});

marketingRouter.patch("/me/loyalty/dates", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
  const data = z.object({ birthDate: dateSchema, anniversaryDate: dateSchema }).strict().parse(request.body);

  const updated = await db.user.update({
    where: { id: session.actorId },
    data: {
      ...(data.birthDate !== undefined ? { birthDate: data.birthDate ? new Date(`${data.birthDate}T00:00:00.000Z`) : null } : {}),
      ...(data.anniversaryDate !== undefined
        ? { anniversaryDate: data.anniversaryDate ? new Date(`${data.anniversaryDate}T00:00:00.000Z`) : null }
        : {}),
    },
    select: { birthDate: true, anniversaryDate: true },
  });
  response.json({
    birthDate: updated.birthDate ? updated.birthDate.toISOString().slice(0, 10) : null,
    anniversaryDate: updated.anniversaryDate ? updated.anniversaryDate.toISOString().slice(0, 10) : null,
  });
});

marketingRouter.post("/me/loyalty/claim/:kind", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const kind = z.enum(["BIRTHDAY", "ANNIVERSARY"]).parse(request.params.kind);
  const now = new Date();
  const year = now.getUTCFullYear();

  const result = await db.$transaction(
    async (tx) => {
      const [user, loyaltyCfg, rewardCfg] = await Promise.all([
        tx.user.findUniqueOrThrow({ where: { id: session.actorId }, select: { birthDate: true, anniversaryDate: true } }),
        getLoyaltyConfig(tx),
        getRewardConfig(tx),
      ]);
      const targetDate = kind === "BIRTHDAY" ? user.birthDate : user.anniversaryDate;
      if (!targetDate) {
        throw new ApiError(422, "DATE_MISSING", `Save your ${kind.toLowerCase()} date first.`);
      }
      if (targetDate.getUTCMonth() !== now.getUTCMonth() || targetDate.getUTCDate() !== now.getUTCDate()) {
        throw new ApiError(422, "NOT_ELIGIBLE_TODAY", `Your ${kind.toLowerCase()} reward can only be claimed on that calendar date.`);
      }
      const already = await tx.loyaltyMilestoneEvent.findUnique({
        where: { userId_kind_year: { userId: session.actorId, kind, year } },
      });
      if (already) {
        throw new ApiError(409, "ALREADY_CLAIMED", `You already claimed your ${kind.toLowerCase()} reward for ${year}.`);
      }
      const coins = kind === "BIRTHDAY" ? loyaltyCfg.birthdayRewardCoins : loyaltyCfg.anniversaryRewardCoins;
      if (coins <= 0) {
        throw new ApiError(422, "REWARD_DISABLED", "This milestone reward is currently set to zero.");
      }

      await tx.loyaltyMilestoneEvent.create({
        data: { userId: session.actorId, kind, year, rewardCoins: coins },
      });
      const expiresAt = new Date(Date.now() + rewardCfg.coinExpiryDays * 86_400_000);
      const ledger = await applyCoinTransaction(tx, {
        userId: session.actorId,
        type: "EARN_CAMPAIGN",
        direction: "CREDIT",
        amount: coins,
        source: `${kind === "BIRTHDAY" ? "Birthday" : "Anniversary"} loyalty reward (${year})`,
        idempotencyKey: `milestone:${session.actorId}:${kind}:${year}`,
        expiresAt,
        reason: "Annual loyalty milestone reward",
      });
      return { coinsAwarded: coins, balance: ledger.wallet.balance };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(result);
});

// Abandoned-cart reminder eligibility respecting consent.
marketingRouter.get("/me/marketing/abandoned-cart-eligibility", async (request, response) => {
  const session = await requireAuth(request);
  const [user, config, cart] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: session.actorId }, select: { marketingOptIn: true, whatsappOptIn: true } }),
    db.$transaction((tx) => getLoyaltyConfig(tx)),
    db.cart.findFirst({ where: { userId: session.actorId, status: "ACTIVE" }, include: { _count: { select: { items: true } } } }),
  ]);
  const staleCutoff = new Date(Date.now() - config.abandonedCartHours * 3600_000);
  const hasItems = Boolean(cart && cart._count.items > 0);
  const stale = Boolean(cart && cart.updatedAt <= staleCutoff);
  const consented = user.marketingOptIn || user.whatsappOptIn;
  response.json({
    eligible: hasItems && stale && consented,
    consented,
    hasActiveCartItems: hasItems,
    stale,
    abandonedCartHours: config.abandonedCartHours,
  });
});
