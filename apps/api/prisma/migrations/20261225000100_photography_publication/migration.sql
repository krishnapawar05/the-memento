-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Publication" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "GalleryVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "tokenDigest" CHAR(64) NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminActivityLog" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actorName" TEXT NOT NULL,
    "sessionId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entityId" UUID NOT NULL,
    "previousValue" JSONB,
    "newValue" JSONB,
    "approvalStatus" TEXT,
    "reason" TEXT NOT NULL,
    "requestId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" UUID NOT NULL,
    "stem" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "variantWidths" INTEGER[],
    "rightsCleared" BOOLEAN NOT NULL DEFAULT false,
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhotographyService" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "introduction" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "coverId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PhotographyService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServicePackage" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "durationMinutes" INTEGER,
    "amountMinor" INTEGER,
    "currency" CHAR(3),
    "features" TEXT[],
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ServicePackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceAddOn" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amountMinor" INTEGER,
    "currency" CHAR(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ServiceAddOn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceReview" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "quote" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "approvedAt" TIMESTAMPTZ(3),
    "hidden" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ServiceReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioProject" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "story" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "serviceId" UUID NOT NULL,
    "coverId" UUID NOT NULL,
    "albumId" UUID,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PortfolioProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GalleryAlbum" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "visibility" "GalleryVisibility" NOT NULL DEFAULT 'PRIVATE',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "serviceId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GalleryAlbum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GalleryImage" (
    "id" UUID NOT NULL,
    "albumId" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "caption" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GalleryImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GalleryVideo" (
    "id" UUID NOT NULL,
    "albumId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "captions" TEXT NOT NULL,
    "rightsCleared" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GalleryVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AboutContent" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "story" TEXT NOT NULL,
    "studio" TEXT NOT NULL,
    "team" JSONB NOT NULL,
    "status" "Publication" NOT NULL DEFAULT 'DRAFT',
    "fixture" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AboutContent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "UserRole_roleId_idx" ON "UserRole"("roleId");

-- CreateIndex
CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenDigest_key" ON "Session"("tokenDigest");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "AdminActivityLog_actorId_createdAt_idx" ON "AdminActivityLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminActivityLog_module_createdAt_idx" ON "AdminActivityLog"("module", "createdAt");

-- CreateIndex
CREATE INDEX "AdminActivityLog_entityId_createdAt_idx" ON "AdminActivityLog"("entityId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_stem_key" ON "MediaAsset"("stem");

-- CreateIndex
CREATE UNIQUE INDEX "PhotographyService_slug_key" ON "PhotographyService"("slug");

-- CreateIndex
CREATE INDEX "PhotographyService_status_position_id_idx" ON "PhotographyService"("status", "position", "id");

-- CreateIndex
CREATE INDEX "PhotographyService_coverId_idx" ON "PhotographyService"("coverId");

-- CreateIndex
CREATE INDEX "ServicePackage_serviceId_status_position_idx" ON "ServicePackage"("serviceId", "status", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ServicePackage_serviceId_slug_key" ON "ServicePackage"("serviceId", "slug");

-- CreateIndex
CREATE INDEX "ServiceAddOn_serviceId_status_position_idx" ON "ServiceAddOn"("serviceId", "status", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceAddOn_serviceId_slug_key" ON "ServiceAddOn"("serviceId", "slug");

-- CreateIndex
CREATE INDEX "ServiceReview_serviceId_hidden_approvedAt_idx" ON "ServiceReview"("serviceId", "hidden", "approvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioProject_slug_key" ON "PortfolioProject"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioProject_albumId_key" ON "PortfolioProject"("albumId");

-- CreateIndex
CREATE INDEX "PortfolioProject_status_position_id_idx" ON "PortfolioProject"("status", "position", "id");

-- CreateIndex
CREATE INDEX "PortfolioProject_serviceId_status_idx" ON "PortfolioProject"("serviceId", "status");

-- CreateIndex
CREATE INDEX "PortfolioProject_coverId_idx" ON "PortfolioProject"("coverId");

-- CreateIndex
CREATE UNIQUE INDEX "GalleryAlbum_slug_key" ON "GalleryAlbum"("slug");

-- CreateIndex
CREATE INDEX "GalleryAlbum_visibility_status_position_id_idx" ON "GalleryAlbum"("visibility", "status", "position", "id");

-- CreateIndex
CREATE INDEX "GalleryAlbum_serviceId_visibility_status_idx" ON "GalleryAlbum"("serviceId", "visibility", "status");

-- CreateIndex
CREATE INDEX "GalleryImage_albumId_status_position_id_idx" ON "GalleryImage"("albumId", "status", "position", "id");

-- CreateIndex
CREATE INDEX "GalleryImage_assetId_idx" ON "GalleryImage"("assetId");

-- CreateIndex
CREATE UNIQUE INDEX "GalleryImage_albumId_assetId_key" ON "GalleryImage"("albumId", "assetId");

-- CreateIndex
CREATE INDEX "GalleryVideo_albumId_status_position_id_idx" ON "GalleryVideo"("albumId", "status", "position", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AboutContent_key_key" ON "AboutContent"("key");

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotographyService" ADD CONSTRAINT "PhotographyService_coverId_fkey" FOREIGN KEY ("coverId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServicePackage" ADD CONSTRAINT "ServicePackage_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceAddOn" ADD CONSTRAINT "ServiceAddOn_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceReview" ADD CONSTRAINT "ServiceReview_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioProject" ADD CONSTRAINT "PortfolioProject_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioProject" ADD CONSTRAINT "PortfolioProject_coverId_fkey" FOREIGN KEY ("coverId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioProject" ADD CONSTRAINT "PortfolioProject_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryAlbum" ADD CONSTRAINT "GalleryAlbum_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryImage" ADD CONSTRAINT "GalleryImage_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryImage" ADD CONSTRAINT "GalleryImage_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GalleryVideo" ADD CONSTRAINT "GalleryVideo_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Database guardrails also apply to writes that bypass HTTP validation.
ALTER TABLE "MediaAsset" ADD CONSTRAINT "media_valid_dimensions"
  CHECK ("width" > 0 AND "height" > 0 AND cardinality("variantWidths") > 0);
ALTER TABLE "ServicePackage" ADD CONSTRAINT "package_valid_duration"
  CHECK ("durationMinutes" IS NULL OR "durationMinutes" > 0);
ALTER TABLE "ServicePackage" ADD CONSTRAINT "package_valid_price"
  CHECK (("amountMinor" IS NULL AND "currency" IS NULL)
    OR ("amountMinor" IS NOT NULL AND "amountMinor" >= 0 AND "currency" IS NOT NULL AND "currency" ~ '^[A-Z]{3}$'));
ALTER TABLE "ServiceAddOn" ADD CONSTRAINT "add_on_valid_price"
  CHECK (("amountMinor" IS NULL AND "currency" IS NULL)
    OR ("amountMinor" IS NOT NULL AND "amountMinor" >= 0 AND "currency" IS NOT NULL AND "currency" ~ '^[A-Z]{3}$'));
ALTER TABLE "ServiceReview" ADD CONSTRAINT "review_valid_rating" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Session" ADD CONSTRAINT "session_hex_digest" CHECK ("tokenDigest" ~ '^[a-f0-9]{64}$');

CREATE FUNCTION reject_admin_activity_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Administrative activity is append-only' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "admin_activity_append_only"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "AdminActivityLog"
FOR EACH STATEMENT EXECUTE FUNCTION reject_admin_activity_mutation();
