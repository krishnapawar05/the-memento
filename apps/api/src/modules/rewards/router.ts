import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireAuth, requireCsrf } from "../access/staff-session.js";
import { createGameChallenge, evaluateGameCompletion, GAME_DEFINITIONS } from "./games.js";
import { ALL_GAMES, applyCoinTransaction, expireDueCoins, getOrCreateWallet, getRewardConfig } from "./ledger.js";

export const rewardsRouter = Router();

rewardsRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const gameTypeSchema = z.enum(ALL_GAMES);

const GAME_SESSION_TTL_MS = 30 * 60 * 1000;

function startOfUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function dayKeyUtc(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function computeCheckinStreak(dates: Date[]) {
  const days = new Set(dates.map(dayKeyUtc));
  let streak = 0;
  const cursor = startOfUtcDay();
  if (!days.has(dayKeyUtc(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (days.has(dayKeyUtc(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return { streak, checkedInToday: days.has(dayKeyUtc(new Date())), recentDays: [...days].sort().reverse().slice(0, 7) };
}

rewardsRouter.get("/rewards/overview", async (_request, response) => {
  const [config, videos] = await Promise.all([
    db.$transaction((tx) => getRewardConfig(tx)),
    db.videoCampaign.findMany({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      take: 24,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        videoUrl: true,
        durationSeconds: true,
        minWatchRatioBps: true,
        rewardCoins: true,
        dailyCapPerUser: true,
        fixture: true,
      },
    }),
  ]);

  const activeSet = new Set(Array.isArray(config.activeGames) ? (config.activeGames as string[]) : []);
  response.json({
    config: {
      coinValueMinor: config.coinValueMinor,
      minRedeemCoins: config.minRedeemCoins,
      maxCoinsPerOrder: config.maxCoinsPerOrder,
      maxOrderDiscountBps: config.maxOrderDiscountBps,
      purchaseEarnRateBps: config.purchaseEarnRateBps,
      reviewEarnCoins: config.reviewEarnCoins,
      referralEarnCoins: config.referralEarnCoins,
      referralEnabled: config.referralEnabled,
      coinExpiryDays: config.coinExpiryDays,
      dailyVideoLimit: config.dailyVideoLimit,
      dailyGameLimit: config.dailyGameLimit,
      isFixtureDefault: config.isFixtureDefault,
    },
    videos,
    games: GAME_DEFINITIONS.map((g) => ({ ...g, active: activeSet.has(g.gameType) })),
  });
});

const coinTxFilterTypes = [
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
] as const;

rewardsRouter.get("/me/coins", async (request, response) => {
  const session = await requireAuth(request);
  const query = z
    .object({
      type: z.enum(coinTxFilterTypes).optional(),
      direction: z.enum(["CREDIT", "DEBIT"]).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .parse(request.query);

  const txWhere: Prisma.CoinTransactionWhereInput = {
    userId: session.actorId,
    ...(query.type ? { type: query.type } : {}),
    ...(query.direction ? { direction: query.direction } : {}),
  };

  const result = await db.$transaction(
    async (tx) => {
      await expireDueCoins(tx, session.actorId);
      const [wallet, config, transactions, total] = await Promise.all([
        getOrCreateWallet(tx, session.actorId),
        getRewardConfig(tx),
        tx.coinTransaction.findMany({
          where: txWhere,
          orderBy: { createdAt: "desc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          select: {
            id: true,
            type: true,
            direction: true,
            amount: true,
            balanceAfter: true,
            source: true,
            reason: true,
            orderId: true,
            expiresAt: true,
            createdAt: true,
          },
        }),
        tx.coinTransaction.count({ where: txWhere }),
      ]);
      return { wallet, config, transactions, total };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json({
    wallet: {
      balance: result.wallet.balance,
      totalEarned: result.wallet.totalEarned,
      totalRedeemed: result.wallet.totalRedeemed,
      totalExpired: result.wallet.totalExpired,
      estimatedValueMinor: result.wallet.balance * result.config.coinValueMinor,
    },
    config: {
      coinValueMinor: result.config.coinValueMinor,
      minRedeemCoins: result.config.minRedeemCoins,
      maxCoinsPerOrder: result.config.maxCoinsPerOrder,
      coinExpiryDays: result.config.coinExpiryDays,
      isFixtureDefault: result.config.isFixtureDefault,
    },
    transactions: result.transactions,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.total,
      pages: Math.max(1, Math.ceil(result.total / query.limit)),
    },
  });
});

rewardsRouter.get("/me/rewards/status", async (request, response) => {
  const session = await requireAuth(request);
  const dayStart = startOfUtcDay();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
  const [config, videoTodayRows, gameTodayRows, checkinRows] = await Promise.all([
    db.$transaction((tx) => getRewardConfig(tx)),
    db.videoWatchSession.findMany({
      where: { userId: session.actorId, status: "REWARDED", rewardedAt: { gte: dayStart } },
      select: { campaignId: true },
    }),
    db.gameSession.findMany({
      where: { userId: session.actorId, status: "COMPLETED", completedAt: { gte: dayStart } },
      select: { gameType: true },
    }),
    db.gameSession.findMany({
      where: {
        userId: session.actorId,
        gameType: "DAILY_CHECKIN",
        status: "COMPLETED",
        completedAt: { gte: thirtyDaysAgo },
      },
      select: { completedAt: true },
      orderBy: { completedAt: "desc" },
      take: 30,
    }),
  ]);

  const videoClaimCountById: Record<string, number> = {};
  for (const row of videoTodayRows) {
    videoClaimCountById[row.campaignId] = (videoClaimCountById[row.campaignId] ?? 0) + 1;
  }
  const gameClaimCountByType: Record<string, number> = {};
  for (const row of gameTodayRows) {
    gameClaimCountByType[row.gameType] = (gameClaimCountByType[row.gameType] ?? 0) + 1;
  }

  response.json({
    timezone: "UTC",
    videosUsedToday: videoTodayRows.length,
    dailyVideoLimit: config.dailyVideoLimit,
    videosRemainingToday: Math.max(0, config.dailyVideoLimit - videoTodayRows.length),
    videoClaimCountById,
    gamesUsedToday: gameTodayRows.length,
    dailyGameLimit: config.dailyGameLimit,
    gamesRemainingToday: Math.max(0, config.dailyGameLimit - gameTodayRows.length),
    gameClaimCountByType,
    checkin: computeCheckinStreak(
      checkinRows.map((r) => r.completedAt).filter((d): d is Date => d !== null),
    ),
  });
});

rewardsRouter.get("/me/rewards/history", async (request, response) => {
  const session = await requireAuth(request);
  const [videoSessions, gameSessions] = await Promise.all([
    db.videoWatchSession.findMany({
      where: { userId: session.actorId },
      orderBy: { startedAt: "desc" },
      take: 30,
      include: { campaign: { select: { title: true, rewardCoins: true } } },
    }),
    db.gameSession.findMany({
      where: { userId: session.actorId },
      orderBy: { startedAt: "desc" },
      take: 30,
      select: { id: true, gameType: true, status: true, score: true, rewardCoins: true, startedAt: true, completedAt: true },
    }),
  ]);
  response.json({ videoSessions, gameSessions });
});

// --- Watch & Earn (server-verified playback duration + daily limits + idempotent claim) ---
rewardsRouter.post("/rewards/videos/:id/start", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const campaignId = uuidSchema.parse(request.params.id);

  const watch = await db.$transaction(async (tx) => {
    const config = await getRewardConfig(tx);
    const campaign = found(
      await tx.videoCampaign.findFirst({ where: { id: campaignId, active: true } }),
      "Video campaign not found.",
    );
    const dayStart = startOfUtcDay();
    const [globalToday, campaignToday] = await Promise.all([
      tx.videoWatchSession.count({ where: { userId: session.actorId, status: "REWARDED", rewardedAt: { gte: dayStart } } }),
      tx.videoWatchSession.count({ where: { userId: session.actorId, campaignId, status: "REWARDED", rewardedAt: { gte: dayStart } } }),
    ]);
    if (globalToday >= config.dailyVideoLimit) {
      throw new ApiError(429, "VIDEO_DAILY_LIMIT", "Daily Watch & Earn limit reached.");
    }
    if (campaignToday >= campaign.dailyCapPerUser) {
      throw new ApiError(409, "VIDEO_ALREADY_CLAIMED", "You already claimed this video's reward today.");
    }

    return tx.videoWatchSession.create({
      data: {
        campaignId,
        userId: session.actorId,
        playbackToken: randomBytes(24).toString("base64url"),
        status: "WATCHING",
      },
      include: { campaign: { select: { title: true, durationSeconds: true, minWatchRatioBps: true, rewardCoins: true, videoUrl: true } } },
    });
  });

  response.status(201).json({
    sessionId: watch.id,
    playbackToken: watch.playbackToken,
    requiredSeconds: Math.ceil((watch.campaign.durationSeconds * watch.campaign.minWatchRatioBps) / 10_000),
    campaign: watch.campaign,
  });
});

rewardsRouter.post("/rewards/videos/sessions/:sessionId/progress", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const sessionId = uuidSchema.parse(request.params.sessionId);
  const { deltaSeconds, playbackToken } = z
    .object({
      deltaSeconds: z.number().int().min(1).max(30),
      playbackToken: z.string().min(8).max(120).optional(),
    })
    .strict()
    .parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const watch = found(
      await tx.videoWatchSession.findFirst({ where: { id: sessionId, userId: session.actorId }, include: { campaign: true } }),
      "Watch session not found.",
    );
    if (playbackToken && watch.playbackToken !== playbackToken) {
      throw new ApiError(403, "INVALID_PLAYBACK_TOKEN", "Playback token does not match this session.");
    }
    if (watch.status === "REWARDED") return watch;

    const now = new Date();
    // Cap reported progress strictly to real elapsed wall-clock seconds since session start (+2s jitter tolerance).
    const maxWallSeconds = Math.floor((now.getTime() - watch.startedAt.getTime()) / 1000) + 2;
    const nextWatched = Math.min(watch.campaign.durationSeconds, maxWallSeconds, watch.watchedSeconds + deltaSeconds);
    const requiredSeconds = Math.ceil((watch.campaign.durationSeconds * watch.campaign.minWatchRatioBps) / 10_000);

    return tx.videoWatchSession.update({
      where: { id: watch.id },
      data: {
        watchedSeconds: nextWatched,
        lastHeartbeatAt: now,
        status: nextWatched >= requiredSeconds ? "COMPLETED" : "WATCHING",
        completedAt: nextWatched >= requiredSeconds && !watch.completedAt ? now : watch.completedAt,
      },
      include: { campaign: { select: { durationSeconds: true, minWatchRatioBps: true } } },
    });
  });

  const requiredSeconds = Math.ceil((updated.campaign.durationSeconds * updated.campaign.minWatchRatioBps) / 10_000);
  response.json({
    sessionId: updated.id,
    watchedSeconds: updated.watchedSeconds,
    requiredSeconds,
    status: updated.status,
  });
});

rewardsRouter.post("/rewards/videos/sessions/:sessionId/claim", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const sessionId = uuidSchema.parse(request.params.sessionId);

  const result = await db.$transaction(
    async (tx) => {
      const watch = found(
        await tx.videoWatchSession.findFirst({ where: { id: sessionId, userId: session.actorId }, include: { campaign: true } }),
        "Watch session not found.",
      );
      if (watch.status === "REWARDED") {
        throw new ApiError(409, "VIDEO_ALREADY_CLAIMED", "Reward has already been claimed for this watch session.");
      }

      const requiredSeconds = Math.ceil((watch.campaign.durationSeconds * watch.campaign.minWatchRatioBps) / 10_000);
      const elapsedSeconds = Math.floor((Date.now() - watch.startedAt.getTime()) / 1000);
      if (watch.watchedSeconds < requiredSeconds || elapsedSeconds < requiredSeconds - 2) {
        throw new ApiError(
          422,
          "VIDEO_INCOMPLETE",
          `Watch at least ${requiredSeconds} seconds before claiming this reward.`,
        );
      }

      const config = await getRewardConfig(tx);
      const dayStart = startOfUtcDay();
      const [globalToday, campaignToday] = await Promise.all([
        tx.videoWatchSession.count({ where: { userId: session.actorId, status: "REWARDED", rewardedAt: { gte: dayStart } } }),
        tx.videoWatchSession.count({ where: { userId: session.actorId, campaignId: watch.campaignId, status: "REWARDED", rewardedAt: { gte: dayStart } } }),
      ]);
      if (globalToday >= config.dailyVideoLimit) {
        throw new ApiError(429, "VIDEO_DAILY_LIMIT", "Daily Watch & Earn limit reached.");
      }
      if (campaignToday >= watch.campaign.dailyCapPerUser) {
        throw new ApiError(409, "VIDEO_ALREADY_CLAIMED", "You already claimed this video's reward today.");
      }

      const claimKey = `video-claim:${watch.id}`;
      await tx.videoWatchSession.update({
        where: { id: watch.id },
        data: { status: "REWARDED", rewardedAt: new Date(), claimKey },
      });

      const expiresAt = new Date(Date.now() + config.coinExpiryDays * 86_400_000);
      const ledger = await applyCoinTransaction(tx, {
        userId: session.actorId,
        type: "EARN_VIDEO",
        direction: "CREDIT",
        amount: watch.campaign.rewardCoins,
        source: `Watch & Earn: ${watch.campaign.title}`,
        idempotencyKey: claimKey,
        videoId: watch.campaignId,
        expiresAt,
        reason: "Verified video completion",
      });

      return { coinsAwarded: watch.campaign.rewardCoins, balance: ledger.wallet.balance };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(result);
});

// --- Play & Earn (server-authoritative challenges, scoring & duplicate protection) ---
rewardsRouter.post("/rewards/games/:gameType/start", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const gameType = gameTypeSchema.parse(request.params.gameType);

  const created = await db.$transaction(async (tx) => {
    const config = await getRewardConfig(tx);
    const activeGames = Array.isArray(config.activeGames) ? (config.activeGames as string[]) : [];
    if (!activeGames.includes(gameType)) {
      throw new ApiError(403, "GAME_DISABLED", "This game is currently inactive.");
    }

    const def = GAME_DEFINITIONS.find((g) => g.gameType === gameType)!;
    const dayStart = startOfUtcDay();
    const [globalToday, gameToday] = await Promise.all([
      tx.gameSession.count({ where: { userId: session.actorId, status: "COMPLETED", completedAt: { gte: dayStart } } }),
      tx.gameSession.count({ where: { userId: session.actorId, gameType, status: "COMPLETED", completedAt: { gte: dayStart } } }),
    ]);
    if (globalToday >= config.dailyGameLimit) {
      throw new ApiError(429, "GAME_DAILY_LIMIT", "Daily game reward limit reached.");
    }
    if (gameToday >= def.dailyLimit) {
      throw new ApiError(409, "GAME_ALREADY_PLAYED", `You already completed ${def.title} today.`);
    }

    const { secret, publicChallenge } = createGameChallenge(gameType);
    const row = await tx.gameSession.create({
      data: {
        userId: session.actorId,
        gameType,
        status: "STARTED",
        challengeData: secret as Prisma.InputJsonValue,
        idempotencyKey: `game:${session.actorId}:${gameType}:${randomBytes(8).toString("hex")}`,
      },
    });
    return { sessionId: row.id, gameType: row.gameType, challenge: publicChallenge };
  });

  response.status(201).json(created);
});

rewardsRouter.post("/rewards/games/sessions/:sessionId/complete", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const sessionId = uuidSchema.parse(request.params.sessionId);
  // Intentionally strict — rejects client-submitted rewardCoins / score tampering!
  const payload = z
    .object({
      answers: z.array(z.number().int().min(0).max(10)).optional(),
      matchedPairs: z.number().int().min(0).max(20).optional(),
      moves: z.number().int().min(0).max(200).optional(),
    })
    .strict()
    .parse(request.body ?? {});

  const result = await db.$transaction(
    async (tx) => {
      const game = found(
        await tx.gameSession.findFirst({ where: { id: sessionId, userId: session.actorId } }),
        "Game session not found.",
      );
      if (game.status !== "STARTED") {
        throw new ApiError(409, "GAME_ALREADY_CLAIMED", "This game session has already been completed.");
      }

      if (Date.now() - game.startedAt.getTime() > GAME_SESSION_TTL_MS) {
        await tx.gameSession.update({ where: { id: game.id }, data: { status: "EXPIRED" } });
        throw new ApiError(410, "GAME_SESSION_EXPIRED", "This game session has expired. Start a new session to play.");
      }

      const config = await getRewardConfig(tx);
      const activeGames = Array.isArray(config.activeGames) ? (config.activeGames as string[]) : [];
      if (!activeGames.includes(game.gameType)) {
        throw new ApiError(403, "GAME_DISABLED", "This game is currently inactive.");
      }

      const dayStart = startOfUtcDay();
      const def = GAME_DEFINITIONS.find((g) => g.gameType === game.gameType)!;
      const [globalToday, doneToday] = await Promise.all([
        tx.gameSession.count({
          where: { userId: session.actorId, status: "COMPLETED", completedAt: { gte: dayStart } },
        }),
        tx.gameSession.count({
          where: { userId: session.actorId, gameType: game.gameType, status: "COMPLETED", completedAt: { gte: dayStart } },
        }),
      ]);
      if (globalToday >= config.dailyGameLimit) {
        throw new ApiError(429, "GAME_DAILY_LIMIT", "Daily game reward limit reached.");
      }
      if (doneToday >= def.dailyLimit) {
        throw new ApiError(409, "GAME_ALREADY_PLAYED", `You already claimed ${def.title} today.`);
      }

      let evaluated: { score: number; rewardCoins: number; outcome: Record<string, unknown> };
      try {
        evaluated = evaluateGameCompletion(game.gameType, (game.challengeData ?? {}) as Record<string, unknown>, payload);
      } catch (err) {
        throw new ApiError(422, "GAME_VALIDATION_FAILED", err instanceof Error ? err.message : "Invalid game submission.");
      }

      await tx.gameSession.update({
        where: { id: game.id },
        data: {
          status: "COMPLETED",
          clientResult: payload as Prisma.InputJsonValue,
          score: evaluated.score,
          rewardCoins: evaluated.rewardCoins,
          completedAt: new Date(),
        },
      });

      let balance: number | null = null;
      if (evaluated.rewardCoins > 0) {
        const expiresAt = new Date(Date.now() + config.coinExpiryDays * 86_400_000);
        const ledger = await applyCoinTransaction(tx, {
          userId: session.actorId,
          type: "EARN_GAME",
          direction: "CREDIT",
          amount: evaluated.rewardCoins,
          source: `Game: ${def.title}`,
          idempotencyKey: `game-reward:${game.id}`,
          gameSessionId: game.id,
          expiresAt,
          reason: "Server-validated game completion",
        });
        balance = ledger.wallet.balance;
      } else {
        const wallet = await getOrCreateWallet(tx, session.actorId);
        balance = wallet.balance;
      }

      return { ...evaluated, balance, gameType: game.gameType };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(result);
});
