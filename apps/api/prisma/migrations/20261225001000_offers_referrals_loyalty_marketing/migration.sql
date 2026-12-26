-- Phase 10: Offers, Coupons, Referrals, Loyalty and Marketing

CREATE TYPE "CampaignKind" AS ENUM (
  'GENERAL',
  'FIRST_ORDER',
  'FESTIVAL',
  'FLASH_SALE',
  'SEASONAL',
  'PRODUCT',
  'CATEGORY',
  'CUSTOMER_SPECIFIC'
);

CREATE TYPE "LoyaltyTier" AS ENUM ('IVORY', 'BRONZE', 'GOLD', 'HEIRLOOM');

CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'QUALIFIED', 'REWARDED', 'BLOCKED');

ALTER TABLE "User"
  ADD COLUMN "referralCode" TEXT,
  ADD COLUMN "birthDate" DATE,
  ADD COLUMN "anniversaryDate" DATE,
  ADD COLUMN "loyaltyTier" "LoyaltyTier" NOT NULL DEFAULT 'IVORY';
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

ALTER TABLE "Offer"
  ADD COLUMN "kind" "CampaignKind" NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN "perUserLimit" INTEGER CHECK ("perUserLimit" IS NULL OR "perUserLimit" >= 1),
  ADD COLUMN "allowCoinStacking" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "isFlashSale" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "bannerHeadline" TEXT,
  ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "productIds" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "categoryIds" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "customerIds" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "Offer_kind_active_idx" ON "Offer"("kind", "active");

ALTER TABLE "Order" ADD COLUMN "promotionSnapshot" JSONB;

CREATE TABLE "ReferralRecord" (
  "id" UUID NOT NULL,
  "referrer_id" UUID NOT NULL,
  "referred_user_id" UUID NOT NULL,
  "referralCode" TEXT NOT NULL,
  "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
  "qualifyingOrderId" UUID,
  "rewardCoins" INTEGER NOT NULL DEFAULT 0 CHECK ("rewardCoins" >= 0),
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "qualifiedAt" TIMESTAMPTZ(3),
  "rewardedAt" TIMESTAMPTZ(3),
  CONSTRAINT "ReferralRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReferralRecord_no_self_referral" CHECK ("referrer_id" <> "referred_user_id"),
  CONSTRAINT "ReferralRecord_referrer_fkey" FOREIGN KEY ("referrer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReferralRecord_referred_fkey" FOREIGN KEY ("referred_user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReferralRecord_referred_user_id_key" ON "ReferralRecord"("referred_user_id");
CREATE UNIQUE INDEX "ReferralRecord_idempotencyKey_key" ON "ReferralRecord"("idempotencyKey");
CREATE INDEX "ReferralRecord_referrer_id_createdAt_idx" ON "ReferralRecord"("referrer_id", "createdAt");
CREATE INDEX "ReferralRecord_status_idx" ON "ReferralRecord"("status");

CREATE TABLE "LoyaltyConfig" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "birthdayRewardCoins" INTEGER NOT NULL DEFAULT 50 CHECK ("birthdayRewardCoins" >= 0),
  "anniversaryRewardCoins" INTEGER NOT NULL DEFAULT 75 CHECK ("anniversaryRewardCoins" >= 0),
  "bronzeSpendMinor" INTEGER NOT NULL DEFAULT 500000 CHECK ("bronzeSpendMinor" >= 0),
  "goldSpendMinor" INTEGER NOT NULL DEFAULT 1500000 CHECK ("goldSpendMinor" >= 0),
  "heirloomSpendMinor" INTEGER NOT NULL DEFAULT 3000000 CHECK ("heirloomSpendMinor" >= 0),
  "abandonedCartHours" INTEGER NOT NULL DEFAULT 24 CHECK ("abandonedCartHours" >= 1),
  "isFixtureDefault" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "LoyaltyConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LoyaltyMilestoneEvent" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "kind" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "rewardCoins" INTEGER NOT NULL CHECK ("rewardCoins" >= 0),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LoyaltyMilestoneEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LoyaltyMilestoneEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LoyaltyMilestoneEvent_userId_kind_year_key" ON "LoyaltyMilestoneEvent"("userId", "kind", "year");
CREATE INDEX "LoyaltyMilestoneEvent_userId_createdAt_idx" ON "LoyaltyMilestoneEvent"("userId", "createdAt");
