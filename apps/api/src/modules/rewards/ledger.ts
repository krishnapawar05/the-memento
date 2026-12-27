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
 * Uses FEFO (first-expiring, first-out) allocation so already-spent older credits
 * never cause newer unexpired coins to be mistakenly expired.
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
    orderBy: [{ expiresAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    take: 100,
  });
  if (due.length === 0) return 0;

  // Compute net coins consumed by non-expiry debits (minus order-coin reversals which restore spent coins).
  const [nonExpireDebits, reversedOrderCredits, allCredits] = await Promise.all([
    tx.coinTransaction.aggregate({
      where: { userId, direction: "DEBIT", type: { not: "EXPIRE" } },
      _sum: { amount: true },
    }),
    tx.coinTransaction.aggregate({
      where: { userId, direction: "CREDIT", type: "REVERSE_ORDER" },
      _sum: { amount: true },
    }),
    tx.coinTransaction.findMany({
      where: { userId, direction: "CREDIT", type: { not: "REVERSE_ORDER" } },
      select: { id: true, amount: true, expiresAt: true, expiredProcessed: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
  ]);

  let spentToAllocate = Math.max(
    0,
    (nonExpireDebits._sum.amount ?? 0) - (reversedOrderCredits._sum.amount ?? 0),
  );

  // Sort credits strictly FEFO: earliest expiresAt first, non-expiring last.
  const fefoCredits = [...allCredits].sort((a, b) => {
    const aTime = a.expiresAt ? a.expiresAt.getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.expiresAt ? b.expiresAt.getTime() : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    const cDiff = a.createdAt.getTime() - b.createdAt.getTime();
    return cDiff !== 0 ? cDiff : a.id.localeCompare(b.id);
  });

  const remainingByTxId = new Map<string, number>();
  for (const credit of fefoCredits) {
    if (credit.expiredProcessed) {
      remainingByTxId.set(credit.id, 0);
      continue;
    }
    const consumed = Math.min(credit.amount, spentToAllocate);
    spentToAllocate -= consumed;
    remainingByTxId.set(credit.id, Math.max(0, credit.amount - consumed));
  }

  let totalExpiredNow = 0;
  for (const row of due) {
    const wallet = await getOrCreateWallet(tx, userId);
    const unspentFromRow = remainingByTxId.get(row.id) ?? row.amount;
    const debitAmount = Math.min(unspentFromRow, wallet.balance);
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
        reason: `Expired unspent credit from ${row.source}`,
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
  if (!order) return;

  // 1. Restore coins redeemed on checkout (idempotent via order-reverse:<orderId>).
  if (order.coinsApplied > 0) {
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

  // 2. Claw back any purchase reward coins already earned for this order (capped safely to current balance).
  const earnedTx = await tx.coinTransaction.findUnique({
    where: { idempotencyKey: `order-earn:${order.id}` },
    select: { id: true, amount: true },
  });
  if (earnedTx && earnedTx.amount > 0) {
    const wallet = await getOrCreateWallet(tx, order.userId);
    const clawback = Math.min(earnedTx.amount, wallet.balance);
    if (clawback > 0) {
      await applyCoinTransaction(tx, {
        userId: order.userId,
        type: "REVERSE_ORDER",
        direction: "DEBIT",
        amount: clawback,
        source: `Purchase reward reversal (${order.orderNumber})`,
        idempotencyKey: `order-earn-reverse:${order.id}`,
        orderId: order.id,
        actorId,
        reason,
        metadata: { earnedTxId: earnedTx.id, originalEarned: earnedTx.amount, reversedAmount: clawback },
      });
    }
  }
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
