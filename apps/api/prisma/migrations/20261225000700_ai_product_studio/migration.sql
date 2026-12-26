-- CreateEnum
CREATE TYPE "AiRequestStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- AlterTable CartItem
ALTER TABLE "CartItem" ADD COLUMN "generatedDesignId" UUID;
CREATE INDEX "CartItem_generatedDesignId_idx" ON "CartItem"("generatedDesignId");

-- CreateTable AiStudioConfig
CREATE TABLE "AiStudioConfig" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "enabledOps" TEXT[],
  "styles" TEXT[],
  "templates" JSONB NOT NULL,
  "maxPerUserDay" INTEGER NOT NULL DEFAULT 10,
  "maxGlobalDay" INTEGER NOT NULL DEFAULT 500,
  "safetyEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "AiStudioConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable AiGenerationRequest
CREATE TABLE "AiGenerationRequest" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "productType" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "prompt" TEXT NOT NULL DEFAULT '',
  "style" TEXT NOT NULL,
  "templateId" TEXT,
  "inputUploadId" UUID,
  "consentAcceptedAt" TIMESTAMPTZ(3),
  "status" "AiRequestStatus" NOT NULL DEFAULT 'PENDING',
  "provider" TEXT NOT NULL,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ(3),
  CONSTRAINT "AiGenerationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable GeneratedDesign
CREATE TABLE "GeneratedDesign" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "requestId" UUID,
  "title" TEXT NOT NULL,
  "productType" TEXT NOT NULL,
  "variantId" UUID,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "widthPx" INTEGER NOT NULL,
  "heightPx" INTEGER NOT NULL,
  "editJson" JSONB NOT NULL,
  "printCheckStatus" "PrintCheckStatus" NOT NULL,
  "printCheckNotes" TEXT NOT NULL,
  "printCheckDetails" JSONB NOT NULL,
  "status" "CustomisationStatus" NOT NULL DEFAULT 'SAVED',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "GeneratedDesign_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "AiStudioConfig_key_key" ON "AiStudioConfig"("key");
CREATE UNIQUE INDEX "AiGenerationRequest_userId_idempotencyKey_key" ON "AiGenerationRequest"("userId", "idempotencyKey");
CREATE INDEX "AiGenerationRequest_userId_createdAt_idx" ON "AiGenerationRequest"("userId", "createdAt");
CREATE INDEX "AiGenerationRequest_status_createdAt_idx" ON "AiGenerationRequest"("status", "createdAt");
CREATE UNIQUE INDEX "GeneratedDesign_storageKey_key" ON "GeneratedDesign"("storageKey");
CREATE INDEX "GeneratedDesign_userId_createdAt_idx" ON "GeneratedDesign"("userId", "createdAt");
CREATE INDEX "GeneratedDesign_requestId_idx" ON "GeneratedDesign"("requestId");

-- Foreign Keys
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_generatedDesignId_fkey" FOREIGN KEY ("generatedDesignId") REFERENCES "GeneratedDesign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiGenerationRequest" ADD CONSTRAINT "AiGenerationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeneratedDesign" ADD CONSTRAINT "GeneratedDesign_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeneratedDesign" ADD CONSTRAINT "GeneratedDesign_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AiGenerationRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Constraints
ALTER TABLE "AiStudioConfig" ADD CONSTRAINT "ai_config_valid_limits" CHECK ("maxPerUserDay" BETWEEN 1 AND 500 AND "maxGlobalDay" BETWEEN 1 AND 100000);
ALTER TABLE "GeneratedDesign" ADD CONSTRAINT "generated_design_valid_dims" CHECK ("sizeBytes" > 0 AND "widthPx" > 0 AND "heightPx" > 0);
