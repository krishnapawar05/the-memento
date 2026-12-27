import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { ALL_GAMES, applyCoinTransaction, expireDueCoins, getOrCreateWallet, getRewardConfig } from "./ledger.js";

export const rewardsManagement = Router();

rewardsManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(300);

rewardsManagement.get("/rewards/config", async (request, response) => {
  await requirePermission(request, "rewards.manage");
  const config = await db.$transaction((tx) => getRewardConfig(tx));
  response.json(config);
});

rewardsManagement.put("/rewards/config", async (request, response) => {
  // System-level economics require restricted permission (Super Admin only).
  const actor = await requirePermission(request, "settings.restricted");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      coinValueMinor: z.number().int().min(0).max(100_000).optional(),
      minRedeemCoins: z.number().int().min(0).max(100_000).optional(),
      maxCoinsPerOrder: z.number().int().min(0).max(1_000_000).optional(),
      maxOrderDiscountBps: z.number().int().min(0).max(10_000).optional(),
      purchaseEarnRateBps: z.number().int().min(0).max(5000).optional(),
      reviewEarnCoins: z.number().int().min(0).max(10_000).optional(),
      referralEarnCoins: z.number().int().min(0).max(50_000).optional(),
      referralEnabled: z.boolean().optional(),
      coinExpiryDays: z.number().int().min(1).max(3650).optional(),
      dailyVideoLimit: z.number().int().min(0).max(100).optional(),
      dailyGameLimit: z.number().int().min(0).max(100).optional(),
      activeGames: z.array(z.enum(ALL_GAMES)).optional(),
      isFixtureDefault: z.boolean().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const { reason, ...patch } = data;
  const next = await db.$transaction(async (tx) => {
    const before = await getRewardConfig(tx);
    const updated = await tx.rewardConfig.update({
      where: { id: "default" },
      data: {
        ...patch,
        updatedById: actor.actorId,
      },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_reward_config",
        module: "rewards-config",
        entityId: "00000000-0000-0000-0000-000000000009",
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      before,
      updated,
    );
    return updated;
  });

  response.json(next);
});

rewardsManagement.get("/rewards/videos", async (request, response) => {
  await requirePermission(request, "rewards.manage");
  const items = await db.videoCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  response.json({ items });
});

rewardsManagement.post("/rewards/videos", async (request, response) => {
  const actor = await requirePermission(request, "rewards.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(80),
      title: z.string().trim().min(3).max(120),
      description: z.string().trim().min(5).max(500),
      videoUrl: z.string().trim().min(1).max(300),
      durationSeconds: z.number().int().min(5).max(600),
      minWatchRatioBps: z.number().int().min(5000).max(10_000).default(9000),
      rewardCoins: z.number().int().min(1).max(5000),
      dailyCapPerUser: z.number().int().min(1).max(10).default(1),
      active: z.boolean().default(true),
      fixture: z.boolean().default(false),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const { reason, ...fields } = data;
  const created = await db.$transaction(async (tx) => {
    const row = await tx.videoCampaign.create({ data: fields });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "create_video_campaign",
        module: "rewards-videos",
        entityId: row.id,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      null,
      row,
    );
    return row;
  });

  response.status(201).json(created);
});

rewardsManagement.patch("/rewards/videos/:id", async (request, response) => {
  const actor = await requirePermission(request, "rewards.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const id = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      title: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().min(5).max(500).optional(),
      videoUrl: z.string().trim().min(1).max(300).optional(),
      durationSeconds: z.number().int().min(5).max(600).optional(),
      minWatchRatioBps: z.number().int().min(5000).max(10_000).optional(),
      rewardCoins: z.number().int().min(1).max(5000).optional(),
      dailyCapPerUser: z.number().int().min(1).max(10).optional(),
      active: z.boolean().optional(),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const { reason, ...patch } = data;
  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.videoCampaign.findUnique({ where: { id } }), "Video campaign not found.");
    const row = await tx.videoCampaign.update({ where: { id }, data: patch });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_video_campaign",
        module: "rewards-videos",
        entityId: id,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      before,
      row,
    );
    return row;
  });

  response.json(updated);
});

function csvCell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

rewardsManagement.get("/rewards/wallets", async (request, response) => {
  await requirePermission(request, "rewards.manage");
  const query = z
    .object({
      search: z.string().trim().max(120).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .parse(request.query);

  const where: Prisma.CoinWalletWhereInput = query.search
    ? {
        user: {
          OR: [
            { email: { contains: query.search, mode: "insensitive" } },
            { displayName: { contains: query.search, mode: "insensitive" } },
          ],
        },
      }
    : {};

  const [items, total, config] = await Promise.all([
    db.coinWallet.findMany({
      where,
      orderBy: { balance: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: {
        user: { select: { id: true, displayName: true, email: true } },
      },
    }),
    db.coinWallet.count({ where }),
    db.$transaction((tx) => getRewardConfig(tx)),
  ]);

  response.json({
    items: items.map((w) => ({
      ...w,
      estimatedValueMinor: w.balance * config.coinValueMinor,
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
});

rewardsManagement.get("/rewards/report", async (request, response) => {
  await requirePermission(request, "rewards.manage");
  const query = z
    .object({
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
      type: z
        .enum([
          "EARN_PURCHASE",
          "EARN_VIDEO",
          "EARN_GAME",
          "EARN_REVIEW",
          "EARN_CAMPAIGN",
          "EARN_REFERRAL",
          "ADMIN_CREDIT",
          "ADMIN_DEBIT",
          "RESERVE_ORDER",
          "REDEEM_ORDER",
          "REVERSE_ORDER",
          "EXPIRE",
        ])
        .optional(),
      direction: z.enum(["CREDIT", "DEBIT"]).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
      format: z.enum(["json", "csv"]).default("json"),
    })
    .parse(request.query);

  const createdAtFilter: Prisma.DateTimeFilter = {};
  if (query.from) createdAtFilter.gte = new Date(query.from);
  if (query.to) createdAtFilter.lte = new Date(query.to);

  const where: Prisma.CoinTransactionWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.direction ? { direction: query.direction } : {}),
    ...(Object.keys(createdAtFilter).length > 0 ? { createdAt: createdAtFilter } : {}),
  };

  if (query.format === "csv") {
    const rows = await db.coinTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 2000,
      include: { user: { select: { email: true, displayName: true } } },
    });
    const header = ["Timestamp", "Customer", "Email", "Type", "Direction", "Amount", "BalanceAfter", "Source", "Reason", "OrderId"];
    const csvLines = [
      header.map(csvCell).join(","),
      ...rows.map((r) =>
        [
          r.createdAt.toISOString(),
          r.user.displayName,
          r.user.email,
          r.type,
          r.direction,
          r.amount,
          r.balanceAfter,
          r.source,
          r.reason ?? "",
          r.orderId ?? "",
        ]
          .map(csvCell)
          .join(","),
      ),
    ];
    response.set("Content-Type", "text/csv; charset=utf-8");
    response.set("Content-Disposition", 'attachment; filename="memento-coin-transactions.csv"');
    response.send(csvLines.join("\n"));
    return;
  }

  const [config, walletAgg, byType, transactions, total] = await Promise.all([
    db.$transaction((tx) => getRewardConfig(tx)),
    db.coinWallet.aggregate({
      _sum: { balance: true, totalEarned: true, totalRedeemed: true, totalExpired: true },
      _count: { id: true },
    }),
    db.coinTransaction.groupBy({
      by: ["type", "direction"],
      where,
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.coinTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: { user: { select: { id: true, displayName: true, email: true } } },
    }),
    db.coinTransaction.count({ where }),
  ]);

  const outstandingCoins = walletAgg._sum.balance ?? 0;
  response.json({
    summary: {
      walletCount: walletAgg._count.id,
      outstandingCoins,
      outstandingLiabilityMinor: outstandingCoins * config.coinValueMinor,
      totalEarned: walletAgg._sum.totalEarned ?? 0,
      totalRedeemed: walletAgg._sum.totalRedeemed ?? 0,
      totalExpired: walletAgg._sum.totalExpired ?? 0,
      coinValueMinor: config.coinValueMinor,
      isFixtureDefault: config.isFixtureDefault,
    },
    breakdown: byType.map((row) => ({
      type: row.type,
      direction: row.direction,
      count: row._count.id,
      totalCoins: row._sum.amount ?? 0,
    })),
    transactions,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
});

rewardsManagement.get("/rewards/wallets/:userId", async (request, response) => {
  await requirePermission(request, "rewards.manage");
  const userId = uuidSchema.parse(request.params.userId);
  const result = await db.$transaction(async (tx) => {
    found(await tx.user.findUnique({ where: { id: userId }, select: { id: true } }), "Customer not found.");
    await expireDueCoins(tx, userId);
    const wallet = await getOrCreateWallet(tx, userId);
    const transactions = await tx.coinTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return { wallet, transactions };
  });
  response.json(result);
});

rewardsManagement.post("/rewards/wallets/:userId/adjust", async (request, response) => {
  const actor = await requirePermission(request, "rewards.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const userId = uuidSchema.parse(request.params.userId);
  const data = z
    .object({
      direction: z.enum(["CREDIT", "DEBIT"]),
      amount: z.number().int().min(1).max(100_000),
      reason: reasonSchema,
      idempotencyKey: z.string().trim().min(8).max(120),
    })
    .strict()
    .parse(request.body);

  const outcome = await db.$transaction(
    async (tx) => {
      found(await tx.user.findUnique({ where: { id: userId }, select: { id: true } }), "Customer not found.");
      const config = await getRewardConfig(tx);
      const before = await getOrCreateWallet(tx, userId);
      const res = await applyCoinTransaction(tx, {
        userId,
        type: data.direction === "CREDIT" ? "ADMIN_CREDIT" : "ADMIN_DEBIT",
        direction: data.direction,
        amount: data.amount,
        source: data.direction === "CREDIT" ? "Admin manual credit" : "Admin manual debit",
        idempotencyKey: `admin-adj:${data.idempotencyKey}`,
        reason: data.reason,
        actorId: actor.actorId,
        expiresAt: data.direction === "CREDIT" ? new Date(Date.now() + config.coinExpiryDays * 86_400_000) : null,
      });
      if (!res.replayed) {
        await recordActivity(
          tx,
          {
            actorId: actor.actorId,
            actorName: actor.actorName,
            sessionId: actor.sessionId,
            ipAddress: clientIp(request),
            action: data.direction === "CREDIT" ? "manual_coin_credit" : "manual_coin_debit",
            module: "rewards-wallets",
            entityId: userId,
            approvalStatus: null,
            reason: data.reason,
            requestId: randomUUID(),
          },
          { balance: before.balance },
          { balance: res.wallet.balance, amount: data.amount, direction: data.direction },
        );
      }
      return res;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  if (outcome.wallet.balance < 0) {
    throw new ApiError(409, "NEGATIVE_BALANCE", "Wallet balance cannot be negative.");
  }
  response.status(outcome.replayed ? 200 : 201).json(outcome);
});
