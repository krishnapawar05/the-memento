-- CreateEnums
CREATE TYPE "ModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');
CREATE TYPE "FeedbackKind" AS ENUM ('FEEDBACK', 'SUGGESTION', 'COMPLAINT', 'TESTIMONIAL');
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "TicketCategory" AS ENUM ('GENERAL', 'ORDER_COMPLAINT', 'BOOKING_ENQUIRY', 'CUSTOMISATION');

-- AlterTable GalleryAlbum
ALTER TABLE "GalleryAlbum"
  ADD COLUMN "ownerId" UUID,
  ADD COLUMN "allowDownloads" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publicConsentGranted" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "GalleryAlbum_ownerId_idx" ON "GalleryAlbum"("ownerId");
ALTER TABLE "GalleryAlbum" ADD CONSTRAINT "GalleryAlbum_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable ServiceReview & ProductReview
ALTER TABLE "ServiceReview" ADD COLUMN "staffResponse" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN "staffResponse" TEXT;

-- CreateTable GalleryGrant
CREATE TABLE "GalleryGrant" (
  "id" UUID NOT NULL,
  "albumId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "canDownload" BOOLEAN NOT NULL DEFAULT false,
  "revokedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GalleryGrant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GalleryGrant_albumId_userId_key" ON "GalleryGrant"("albumId", "userId");
CREATE INDEX "GalleryGrant_userId_revokedAt_idx" ON "GalleryGrant"("userId", "revokedAt");
ALTER TABLE "GalleryGrant" ADD CONSTRAINT "GalleryGrant_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GalleryGrant" ADD CONSTRAINT "GalleryGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable GalleryShareLink
CREATE TABLE "GalleryShareLink" (
  "id" UUID NOT NULL,
  "albumId" UUID NOT NULL,
  "tokenDigest" CHAR(64) NOT NULL,
  "allowDownloads" BOOLEAN NOT NULL DEFAULT false,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "revokedAt" TIMESTAMPTZ(3),
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GalleryShareLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GalleryShareLink_tokenDigest_key" ON "GalleryShareLink"("tokenDigest");
CREATE INDEX "GalleryShareLink_albumId_revokedAt_idx" ON "GalleryShareLink"("albumId", "revokedAt");
CREATE INDEX "GalleryShareLink_expiresAt_idx" ON "GalleryShareLink"("expiresAt");
ALTER TABLE "GalleryShareLink" ADD CONSTRAINT "GalleryShareLink_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GalleryShareLink" ADD CONSTRAINT "share_token_hex_digest" CHECK ("tokenDigest" ~ '^[a-f0-9]{64}$');

-- CreateTable GalleryFavourite
CREATE TABLE "GalleryFavourite" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "albumId" UUID NOT NULL,
  "imageId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GalleryFavourite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GalleryFavourite_userId_imageId_key" ON "GalleryFavourite"("userId", "imageId");
CREATE INDEX "GalleryFavourite_userId_albumId_idx" ON "GalleryFavourite"("userId", "albumId");
ALTER TABLE "GalleryFavourite" ADD CONSTRAINT "GalleryFavourite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GalleryFavourite" ADD CONSTRAINT "GalleryFavourite_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "GalleryAlbum"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GalleryFavourite" ADD CONSTRAINT "GalleryFavourite_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "GalleryImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable Feedback
CREATE TABLE "Feedback" (
  "id" UUID NOT NULL,
  "userId" UUID,
  "kind" "FeedbackKind" NOT NULL DEFAULT 'FEEDBACK',
  "rating" INTEGER,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "attribution" TEXT NOT NULL,
  "attachmentUploadId" UUID,
  "status" "ModerationStatus" NOT NULL DEFAULT 'PENDING',
  "staffResponse" TEXT,
  "approvedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Feedback_status_kind_createdAt_idx" ON "Feedback"("status", "kind", "createdAt");
CREATE INDEX "Feedback_userId_createdAt_idx" ON "Feedback"("userId", "createdAt");
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Feedback" ADD CONSTRAINT "feedback_valid_rating" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5);

-- CreateTable ContactEnquiry
CREATE TABLE "ContactEnquiry" (
  "id" UUID NOT NULL,
  "userId" UUID,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "topic" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" "EnquiryStatus" NOT NULL DEFAULT 'OPEN',
  "staffNote" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ContactEnquiry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContactEnquiry_status_createdAt_idx" ON "ContactEnquiry"("status", "createdAt");
ALTER TABLE "ContactEnquiry" ADD CONSTRAINT "ContactEnquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable SupportTicket
CREATE TABLE "SupportTicket" (
  "id" UUID NOT NULL,
  "ticketNumber" TEXT NOT NULL,
  "userId" UUID NOT NULL,
  "category" "TicketCategory" NOT NULL DEFAULT 'GENERAL',
  "orderId" UUID,
  "bookingId" UUID,
  "subject" TEXT NOT NULL,
  "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportTicket_ticketNumber_key" ON "SupportTicket"("ticketNumber");
CREATE INDEX "SupportTicket_userId_createdAt_idx" ON "SupportTicket"("userId", "createdAt");
CREATE INDEX "SupportTicket_status_createdAt_idx" ON "SupportTicket"("status", "createdAt");
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable TicketMessage
CREATE TABLE "TicketMessage" (
  "id" UUID NOT NULL,
  "ticketId" UUID NOT NULL,
  "senderId" UUID NOT NULL,
  "senderRole" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TicketMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TicketMessage_ticketId_createdAt_idx" ON "TicketMessage"("ticketId", "createdAt");
ALTER TABLE "TicketMessage" ADD CONSTRAINT "TicketMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable FaqItem
CREATE TABLE "FaqItem" (
  "id" UUID NOT NULL,
  "category" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" "Publication" NOT NULL DEFAULT 'PUBLISHED',
  "fixture" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "FaqItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FaqItem_status_position_idx" ON "FaqItem"("status", "position");
