-- Phase 11: Admin CMS, Banners, Website Settings and Notifications

CREATE TABLE "SiteContentBlock" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "section" TEXT NOT NULL,
  "heading" TEXT NOT NULL,
  "subheading" TEXT NOT NULL DEFAULT '',
  "body" TEXT NOT NULL DEFAULT '',
  "ctaLabel" TEXT,
  "ctaHref" TEXT,
  "status" "Publication" NOT NULL DEFAULT 'PUBLISHED',
  "updatedById" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "SiteContentBlock_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SiteContentBlock_key_key" ON "SiteContentBlock"("key");
CREATE INDEX "SiteContentBlock_section_status_idx" ON "SiteContentBlock"("section", "status");

CREATE TABLE "SiteBanner" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "headline" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "ctaLabel" TEXT,
  "ctaHref" TEXT,
  "placement" TEXT NOT NULL DEFAULT 'announcement',
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" "Publication" NOT NULL DEFAULT 'PUBLISHED',
  "startsAt" TIMESTAMPTZ(3),
  "endsAt" TIMESTAMPTZ(3),
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "SiteBanner_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SiteBanner_placement_status_position_idx" ON "SiteBanner"("placement", "status", "position");

CREATE TABLE "WebsiteSetting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "brandName" TEXT NOT NULL DEFAULT 'THE MEMENTO',
  "supportEmail" TEXT,
  "supportPhone" TEXT,
  "whatsappNumber" TEXT,
  "studioAddress" TEXT,
  "businessHours" TEXT,
  "taxRateBps" INTEGER NOT NULL DEFAULT 1200 CHECK ("taxRateBps" BETWEEN 0 AND 5000),
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "announcement" TEXT,
  "isFixture" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "WebsiteSetting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "NotificationRecord" (
  "id" UUID NOT NULL,
  "audience" TEXT NOT NULL DEFAULT 'ALL_STAFF',
  "channel" TEXT NOT NULL DEFAULT 'IN_APP',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdBy" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotificationRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "NotificationRecord_audience_status_createdAt_idx" ON "NotificationRecord"("audience", "status", "createdAt");
