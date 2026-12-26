import { CoinTxDirection, CoinTxType, Prisma } from "@prisma/client";
import { ApiError } from "../../http/errors.js";

export const ALL_GAMES = [
  "SPIN_WHEEL",
  "SCRATCH_CARD",
  "DAILY_CHECKIN",
  "MEMORY_MATCH",
  "QUIZ_CHALLENGE",
] as const;

export type GameTypeValue = (typeof ALL_GAMES)[number];

export async function getRewardConfig(tx: Prisma.TransactionClient) {
  const existing = await tx.rewardConfig.findUnique({ where: { id: "default" } });
  if (existing) return existing;
  return tx.rewardConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      // Configurable development defaults — do NOT treat as B2World-approved production rates.
      coinValueMinor: 100,
      minRedeemCoins: 10,
      maxCoinsPerOrder: 500,
      maxOrderDiscountBps: 5000,
      purchaseEarnRateBps: 200,
      reviewEarnCoins: 25,
      referralEarnCoins: 100,
      referralEnabled: false,
      coinExpiryDays: 180,
      dailyVideoLimit: 5,
      dailyGameLimit: 5,
      activeGames: [...ALL_GAMES],
      isFixtureDefault: true,
    },
  });
}

export async function getOrCreateWallet(tx: Prisma.TransactionClient, userId: string) {
  const existing = await tx.coinWallet.findUnique({ where: { userId } });
  if (existing) return existing;
  return tx.coinWallet.upsert({
    where: { userId },
    update: {},
    create: { userId, balance: 0, totalEarned: 0, totalRedeemed: 0, totalExpired: 0, version: 1 },
  });
}

export type ApplyCoinTxParams = {
  userId: string;
  type: CoinTxType;
  direction: CoinTxDirection;
  amount: number;
  source: string;
  idempotencyKey: string;
  orderId?: string | null;
  videoId?: string | null;
  gameSessionId?: string | null;
  reason?: string | null;
  actorId?: string | null;
  expiresAt?: Date | null;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Atomically records a ledger entry and updates the wallet balance.
 * Must run inside a Serializable transaction to guarantee balance consistency under concurrency.
 */
export async function applyCoinTransaction(tx: Prisma.TransactionClient, params: ApplyCoinTxParams) {
  if (!Number.isInteger(params.amount) || params.amount <= 0) {
    throw new ApiError(422, "INVALID_COIN_AMOUNT", "Coin transaction amount must be a positive integer.");
  }

  const replay = await tx.coinTransaction.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
  if (replay) {
    const wallet = await tx.coinWallet.findUniqueOrThrow({ where: { id: replay.walletId } });
    return { replayed: true, transaction: replay, wallet };
  }

  const wallet = await getOrCreateWallet(tx, params.userId);
  const delta = params.direction === "CREDIT" ? params.amount : -params.amount;
  const nextBalance = wallet.balance + delta;

  if (nextBalance < 0) {
    throw new ApiError(409, "INSUFFICIENT_COINS", `Insufficient coin balance. Available: ${wallet.balance}.`);
  }

  const updatedWallet = await tx.coinWallet.update({
    where: { id: wallet.id },
    data: {
      balance: nextBalance,
      ...(params.type.startsWith("EARN_") || params.type === "ADMIN_CREDIT"
        ? { totalEarned: { increment: params.amount } }
        : {}),
      ...(params.type === "RESERVE_ORDER" || params.type === "REDEEM_ORDER"
        ? { totalRedeemed: { increment: params.amount } }
        : {}),
      ...(params.type === "REVERSE_ORDER" && params.direction === "CREDIT"
        ? { totalRedeemed: { decrement: Math.min(wallet.totalRedeemed, params.amount) } }
        : {}),
      ...(params.type === "EXPIRE" ? { totalExpired: { increment: params.amount } } : {}),
      version: { increment: 1 },
    },
  });

  const transaction = await tx.coinTransaction.create({
    data: {
      walletId: wallet.id,
      userId: params.userId,
      type: params.type,
      direction: params.direction,
      amount: params.amount,
      balanceAfter: nextBalance,
      source: params.source,
      idempotencyKey: params.idempotencyKey,
      orderId: params.orderId ?? null,
      videoId: params.videoId ?? null,
      gameSessionId: params.gameSessionId ?? null,
      reason: params.reason ?? null,
      actorId: params.actorId ?? null,
      expiresAt: params.expiresAt ?? null,
      metadata: params.metadata ?? Prisma.DbNull,
    },
  });

  return { replayed: false, transaction, wallet: updatedWallet };
}

/**
 * Expires any unprocessed credit transactions whose expiry timestamp has passed.
 * Caps each debit to remaining available balance so a wallet never goes negative.
 */
export async function expireDueCoins(tx: Prisma.TransactionClient, userId: string) {
  const now = new Date();
  const due = await tx.coinTransaction.findMany({
    where: {
      userId,
      direction: "CREDIT",
      expiredProcessed: false,
      expiresAt: { lte: now },
    },
    orderBy: { expiresAt: "asc" },
    take: 50,
  });
  if (due.length === 0) return 0;

  let totalExpiredNow = 0;
  for (const row of due) {
    const wallet = await getOrCreateWallet(tx, userId);
    const debitAmount = Math.min(row.amount, wallet.balance);
    await tx.coinTransaction.update({
      where: { id: row.id },
      data: { expiredProcessed: true },
    });
    if (debitAmount > 0) {
      await applyCoinTransaction(tx, {
        userId,
        type: "EXPIRE",
        direction: "DEBIT",
        amount: debitAmount,
        source: "Coin expiry",
        idempotencyKey: `expire:${row.id}`,
        reason: `Expired credit from ${row.source}`,
        metadata: { sourceTxId: row.id },
      });
      totalExpiredNow += debitAmount;
    }
  }
  return totalExpiredNow;
}

export async function computeCoinRedemption(
  tx: Prisma.TransactionClient,
  userId: string,
  requestedCoins: number,
  orderBaseMinor: number,
) {
  await expireDueCoins(tx, userId);
  const config = await getRewardConfig(tx);
  const wallet = await getOrCreateWallet(tx, userId);

  if (requestedCoins <= 0) {
    return { coinsApplied: 0, coinDiscountMinor: 0, availableCoins: wallet.balance, config, message: null };
  }
  if (config.coinValueMinor <= 0) {
    return { coinsApplied: 0, coinDiscountMinor: 0, availableCoins: wallet.balance, config, message: "Coin redemption is currently disabled." };
  }
  if (requestedCoins < config.minRedeemCoins) {
    return {
      coinsApplied: 0,
      coinDiscountMinor: 0,
      availableCoins: wallet.balance,
      config,
      message: `Minimum ${config.minRedeemCoins} coins required to redeem.`,
    };
  }
  if (requestedCoins > wallet.balance) {
    return {
      coinsApplied: 0,
      coinDiscountMinor: 0,
      availableCoins: wallet.balance,
      config,
      message: `Only ${wallet.balance} coins available in your wallet.`,
    };
  }

  const maxDiscountMinor = Math.floor((orderBaseMinor * config.maxOrderDiscountBps) / 10_000);
  const maxCoinsByOrderCap = Math.floor(maxDiscountMinor / config.coinValueMinor);
  const cappedCoins = Math.min(requestedCoins, config.maxCoinsPerOrder, maxCoinsByOrderCap, wallet.balance);

  if (cappedCoins < config.minRedeemCoins) {
    return {
      coinsApplied: 0,
      coinDiscountMinor: 0,
      availableCoins: wallet.balance,
      config,
      message: `Maximum coin discount on this order is below the minimum redemption of ${config.minRedeemCoins} coins.`,
    };
  }

  return {
    coinsApplied: cappedCoins,
    coinDiscountMinor: cappedCoins * config.coinValueMinor,
    availableCoins: wallet.balance,
    config,
    message:
      cappedCoins < requestedCoins
        ? `Applied ${cappedCoins} coins (order limit reached).`
        : `${cappedCoins} coins applied.`,
  };
}

export async function reverseOrderCoins(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string | null,
  reason: string,
) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || order.coinsApplied <= 0) return;
  await applyCoinTransaction(tx, {
    userId: order.userId,
    type: "REVERSE_ORDER",
    direction: "CREDIT",
    amount: order.coinsApplied,
    source: `Order reversal (${order.orderNumber})`,
    idempotencyKey: `order-reverse:${order.id}`,
    orderId: order.id,
    actorId,
    reason,
  });
}

export async function awardPurchaseCoins(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string | null,
) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentStatus !== "PAID") return null;
  const config = await getRewardConfig(tx);
  if (config.purchaseEarnRateBps <= 0 || config.coinValueMinor <= 0) return null;

  const rewardMinor = Math.floor((order.totalMinor * config.purchaseEarnRateBps) / 10_000);
  const coins = Math.floor(rewardMinor / config.coinValueMinor);
  if (coins <= 0) return null;

  const expiresAt = new Date(Date.now() + config.coinExpiryDays * 86_400_000);
  return applyCoinTransaction(tx, {
    userId: order.userId,
    type: "EARN_PURCHASE",
    direction: "CREDIT",
    amount: coins,
    source: `Purchase reward (${order.orderNumber})`,
    idempotencyKey: `order-earn:${order.id}`,
    orderId: order.id,
    actorId,
    expiresAt,
    reason: "Verified paid order reward",
  });
}

export async function awardReviewCoins(
  tx: Prisma.TransactionClient,
  params: { userId: string; entityType: "feedback" | "product_review"; entityId: string; actorId: string | null },
) {
  const config = await getRewardConfig(tx);
  if (config.reviewEarnCoins <= 0) return null;
  const expiresAt = new Date(Date.now() + config.coinExpiryDays * 86_400_000);
  return applyCoinTransaction(tx, {
    userId: params.userId,
    type: "EARN_REVIEW",
    direction: "CREDIT",
    amount: config.reviewEarnCoins,
    source: `Approved ${params.entityType.replace("_", " ")} reward`,
    idempotencyKey: `review-earn:${params.entityType}:${params.entityId}`,
    actorId: params.actorId,
    expiresAt,
    reason: "Approved feedback or review",
  });
}
