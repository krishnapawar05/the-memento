-- CreateEnum
CREATE TYPE "AuthTokenPurpose" AS ENUM ('EMAIL_VERIFY', 'PASSWORD_RESET');

-- AlterTable User
ALTER TABLE "User"
  ADD COLUMN "passwordHash" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ(3),
  ADD COLUMN "marketingOptIn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable Session
ALTER TABLE "Session"
  ADD COLUMN "csrfTokenDigest" CHAR(64),
  ADD COLUMN "audience" TEXT NOT NULL DEFAULT 'customer',
  ADD COLUMN "ipAddress" TEXT,
  ADD COLUMN "userAgent" TEXT,
  ADD COLUMN "lastActivityAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable AdminActivityLog
ALTER TABLE "AdminActivityLog"
  ADD COLUMN "ipAddress" TEXT;

-- CreateTable AuthToken
CREATE TABLE "AuthToken" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "purpose" "AuthTokenPurpose" NOT NULL,
  "tokenDigest" CHAR(64) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable CustomerAddress
CREATE TABLE "CustomerAddress" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "label" TEXT NOT NULL,
  "recipientName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "line1" TEXT NOT NULL,
  "line2" TEXT,
  "city" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "postalCode" TEXT NOT NULL,
  "country" CHAR(2) NOT NULL DEFAULT 'IN',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CustomerAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable AuditLog
CREATE TABLE "AuditLog" (
  "id" UUID NOT NULL,
  "actorId" UUID,
  "sessionId" UUID,
  "eventType" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "requestId" UUID NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenDigest_key" ON "AuthToken"("tokenDigest");
CREATE INDEX "AuthToken_userId_purpose_idx" ON "AuthToken"("userId", "purpose");
CREATE INDEX "AuthToken_expiresAt_idx" ON "AuthToken"("expiresAt");
CREATE INDEX "CustomerAddress_userId_isDefault_idx" ON "CustomerAddress"("userId", "isDefault");
CREATE UNIQUE INDEX "CustomerAddress_one_default_per_user" ON "CustomerAddress"("userId") WHERE "isDefault" = true;
CREATE INDEX "AuditLog_eventType_createdAt_idx" ON "AuditLog"("eventType", "createdAt");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "CustomerAddress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints
ALTER TABLE "Session" ADD CONSTRAINT "session_csrf_hex_digest"
  CHECK ("csrfTokenDigest" IS NULL OR "csrfTokenDigest" ~ '^[a-f0-9]{64}$');
ALTER TABLE "Session" ADD CONSTRAINT "session_valid_audience"
  CHECK ("audience" IN ('customer', 'admin', 'super-admin'));
ALTER TABLE "AuthToken" ADD CONSTRAINT "auth_token_hex_digest"
  CHECK ("tokenDigest" ~ '^[a-f0-9]{64}$');
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "address_valid_country"
  CHECK ("country" ~ '^[A-Z]{2}$');
ALTER TABLE "AuditLog" ADD CONSTRAINT "audit_log_valid_outcome"
  CHECK ("outcome" IN ('SUCCEEDED', 'FAILED', 'DENIED'));
ALTER TABLE "User" ADD CONSTRAINT "user_normalised_email"
  CHECK ("email" = lower(btrim("email")));

-- Append-only enforcement for AuditLog
CREATE TRIGGER "audit_log_append_only"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditLog"
FOR EACH STATEMENT EXECUTE FUNCTION reject_admin_activity_mutation();
