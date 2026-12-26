-- Phase 09: Reward Coins, Ledger, Watch & Earn, and Play & Earn

CREATE TYPE "CoinTxType" AS ENUM (
  'EARN_PURCHASE',
  'EARN_VIDEO',
  'EARN_GAME',
  'EARN_REVIEW',
  'EARN_CAMPAIGN',
  'EARN_REFERRAL',
  'ADMIN_CREDIT',
  'ADMIN_DEBIT',
  'RESERVE_ORDER',
  'REDEEM_ORDER',
  'REVERSE_ORDER',
  'EXPIRE'
);

CREATE TYPE "CoinTxDirection" AS ENUM ('CREDIT', 'DEBIT');

CREATE TYPE "GameType" AS ENUM (
  'SPIN_WHEEL',
  'SCRATCH_CARD',
  'DAILY_CHECKIN',
  'MEMORY_MATCH',
  'QUIZ_CHALLENGE'
);

CREATE TYPE "GameSessionStatus" AS ENUM ('STARTED', 'COMPLETED', 'EXPIRED');

ALTER TABLE "Order" ADD COLUMN "coinsApplied" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "RewardConfig" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "coinValueMinor" INTEGER NOT NULL DEFAULT 100 CHECK ("coinValueMinor" >= 0),
  "minRedeemCoins" INTEGER NOT NULL DEFAULT 10 CHECK ("minRedeemCoins" >= 0),
  "maxCoinsPerOrder" INTEGER NOT NULL DEFAULT 500 CHECK ("maxCoinsPerOrder" >= 0),
  "maxOrderDiscountBps" INTEGER NOT NULL DEFAULT 5000 CHECK ("maxOrderDiscountBps" BETWEEN 0 AND 10000),
  "purchaseEarnRateBps" INTEGER NOT NULL DEFAULT 200 CHECK ("purchaseEarnRateBps" BETWEEN 0 AND 5000),
  "reviewEarnCoins" INTEGER NOT NULL DEFAULT 25 CHECK ("reviewEarnCoins" >= 0),
  "referralEarnCoins" INTEGER NOT NULL DEFAULT 100 CHECK ("referralEarnCoins" >= 0),
  "referralEnabled" BOOLEAN NOT NULL DEFAULT false,
  "coinExpiryDays" INTEGER NOT NULL DEFAULT 180 CHECK ("coinExpiryDays" >= 1),
  "dailyVideoLimit" INTEGER NOT NULL DEFAULT 5 CHECK ("dailyVideoLimit" >= 0),
  "dailyGameLimit" INTEGER NOT NULL DEFAULT 5 CHECK ("dailyGameLimit" >= 0),
  "activeGames" JSONB NOT NULL,
  "isFixtureDefault" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "RewardConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CoinWallet" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "balance" INTEGER NOT NULL DEFAULT 0 CHECK ("balance" >= 0),
  "totalEarned" INTEGER NOT NULL DEFAULT 0 CHECK ("totalEarned" >= 0),
  "totalRedeemed" INTEGER NOT NULL DEFAULT 0 CHECK ("totalRedeemed" >= 0),
  "totalExpired" INTEGER NOT NULL DEFAULT 0 CHECK ("totalExpired" >= 0),
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "CoinWallet_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoinWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CoinWallet_userId_key" ON "CoinWallet"("userId");

CREATE TABLE "CoinTransaction" (
  "id" UUID NOT NULL,
  "walletId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "type" "CoinTxType" NOT NULL,
  "direction" "CoinTxDirection" NOT NULL,
  "amount" INTEGER NOT NULL CHECK ("amount" > 0),
  "balance_after" INTEGER NOT NULL CHECK ("balance_after" >= 0),
  "source" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "orderId" UUID,
  "videoId" UUID,
  "gameSessionId" UUID,
  "reason" TEXT,
  "actorId" UUID,
  "expiresAt" TIMESTAMPTZ(3),
  "expiredProcessed" BOOLEAN NOT NULL DEFAULT false,
  "metadata" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoinTransaction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoinTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CoinWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CoinTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CoinTransaction_idempotencyKey_key" ON "CoinTransaction"("idempotencyKey");
CREATE INDEX "CoinTransaction_userId_createdAt_idx" ON "CoinTransaction"("userId", "createdAt");
CREATE INDEX "CoinTransaction_walletId_createdAt_idx" ON "CoinTransaction"("walletId", "createdAt");
CREATE INDEX "CoinTransaction_orderId_idx" ON "CoinTransaction"("orderId");
CREATE INDEX "CoinTransaction_direction_expiredProcessed_expiresAt_idx" ON "CoinTransaction"("direction", "expiredProcessed", "expiresAt");

CREATE TABLE "VideoCampaign" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "videoUrl" TEXT NOT NULL,
  "durationSeconds" INTEGER NOT NULL CHECK ("durationSeconds" >= 5),
  "minWatchRatioBps" INTEGER NOT NULL DEFAULT 9000 CHECK ("minWatchRatioBps" BETWEEN 5000 AND 10000),
  "rewardCoins" INTEGER NOT NULL CHECK ("rewardCoins" > 0),
  "dailyCapPerUser" INTEGER NOT NULL DEFAULT 1 CHECK ("dailyCapPerUser" >= 1),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "fixture" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "VideoCampaign_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VideoCampaign_slug_key" ON "VideoCampaign"("slug");
CREATE INDEX "VideoCampaign_active_createdAt_idx" ON "VideoCampaign"("active", "createdAt");

CREATE TABLE "VideoWatchSession" (
  "id" UUID NOT NULL,
  "campaignId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "playbackToken" TEXT NOT NULL,
  "watchedSeconds" INTEGER NOT NULL DEFAULT 0 CHECK ("watchedSeconds" >= 0),
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastHeartbeatAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ(3),
  "rewardedAt" TIMESTAMPTZ(3),
  "claimKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'WATCHING',
  CONSTRAINT "VideoWatchSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VideoWatchSession_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "VideoCampaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "VideoWatchSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "VideoWatchSession_playbackToken_key" ON "VideoWatchSession"("playbackToken");
CREATE UNIQUE INDEX "VideoWatchSession_claimKey_key" ON "VideoWatchSession"("claimKey");
CREATE INDEX "VideoWatchSession_userId_campaignId_startedAt_idx" ON "VideoWatchSession"("userId", "campaignId", "startedAt");

CREATE TABLE "GameSession" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "gameType" "GameType" NOT NULL,
  "status" "GameSessionStatus" NOT NULL DEFAULT 'STARTED',
  "challengeData" JSONB NOT NULL,
  "clientResult" JSONB,
  "score" INTEGER,
  "rewardCoins" INTEGER NOT NULL DEFAULT 0 CHECK ("rewardCoins" >= 0),
  "idempotencyKey" TEXT NOT NULL,
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ(3),
  CONSTRAINT "GameSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GameSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GameSession_idempotencyKey_key" ON "GameSession"("idempotencyKey");
CREATE INDEX "GameSession_userId_gameType_startedAt_idx" ON "GameSession"("userId", "gameType", "startedAt");
CREATE INDEX "GameSession_userId_startedAt_idx" ON "GameSession"("userId", "startedAt");
