import { randomBytes } from "node:crypto";
import type { LoyaltyTier, Prisma } from "@prisma/client";
import { applyCoinTransaction, getRewardConfig } from "../rewards/ledger.js";

export async function getLoyaltyConfig(tx: Prisma.TransactionClient) {
  const existing = await tx.loyaltyConfig.findUnique({ where: { id: "default" } });
  if (existing) return existing;
  return tx.loyaltyConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      birthdayRewardCoins: 50,
      anniversaryRewardCoins: 75,
      bronzeSpendMinor: 500_000,
      goldSpendMinor: 1_500_000,
      heirloomSpendMinor: 3_000_000,
      abandonedCartHours: 24,
      isFixtureDefault: true,
    },
  });
}

export function computeLoyaltyTier(
  spendMinor: number,
  config: { bronzeSpendMinor: number; goldSpendMinor: number; heirloomSpendMinor: number },
): LoyaltyTier {
  if (spendMinor >= config.heirloomSpendMinor) return "HEIRLOOM";
  if (spendMinor >= config.goldSpendMinor) return "GOLD";
  if (spendMinor >= config.bronzeSpendMinor) return "BRONZE";
  return "IVORY";
}

export async function ensureReferralCode(tx: Prisma.TransactionClient, userId: string): Promise<string> {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { referralCode: true } });
  if (user.referralCode) return user.referralCode;
  const code = `MEM-${randomBytes(4).toString("hex").toUpperCase()}`;
  const updated = await tx.user.update({
    where: { id: userId },
    data: { referralCode: code },
    select: { referralCode: true },
  });
  return updated.referralCode!;
}

/**
 * Reverses applied promotion redemptions and decrements Offer.usedCount atomically & idempotently.
 */
export async function reverseOrderPromotions(tx: Prisma.TransactionClient, orderId: string) {
  const redemptions = await tx.promotionRedemption.findMany({
    where: { orderId, status: "APPLIED" },
  });
  for (const redemption of redemptions) {
    await tx.promotionRedemption.update({
      where: { id: redemption.id },
      data: { status: "REVERSED" },
    });
    const offer = await tx.offer.findUnique({ where: { id: redemption.offerId }, select: { usedCount: true } });
    if (offer && offer.usedCount > 0) {
      await tx.offer.update({
        where: { id: redemption.offerId },
        data: { usedCount: { decrement: 1 } },
      });
    }
  }
}

/**
 * Qualifies and rewards a pending referral once the referred customer's order is verified PAID.
 */
export async function qualifyReferralForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  buyerUserId: string,
  actorId: string | null,
) {
  const referral = await tx.referralRecord.findUnique({
    where: { referredUserId: buyerUserId },
  });
  if (!referral || referral.status !== "PENDING") return null;

  const config = await getRewardConfig(tx);
  if (!config.referralEnabled || config.referralEarnCoins <= 0) {
    await tx.referralRecord.update({
      where: { id: referral.id },
      data: { status: "QUALIFIED", qualifyingOrderId: orderId, qualifiedAt: new Date() },
    });
    return null;
  }

  const now = new Date();
  await tx.referralRecord.update({
    where: { id: referral.id },
    data: {
      status: "REWARDED",
      qualifyingOrderId: orderId,
      rewardCoins: config.referralEarnCoins,
      qualifiedAt: now,
      rewardedAt: now,
    },
  });

  const expiresAt = new Date(Date.now() + config.coinExpiryDays * 86_400_000);
  return applyCoinTransaction(tx, {
    userId: referral.referrerId,
    type: "EARN_REFERRAL",
    direction: "CREDIT",
    amount: config.referralEarnCoins,
    source: `Referral reward (${referral.referralCode})`,
    idempotencyKey: `referral-reward:${referral.id}`,
    orderId,
    actorId,
    expiresAt,
    reason: "Referred friend completed verified paid order",
  });
}
