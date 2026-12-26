-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('READY', 'REJECTED');
CREATE TYPE "PrintCheckStatus" AS ENUM ('PASSED', 'WARNING', 'FAILED');
CREATE TYPE "CustomisationStatus" AS ENUM ('SAVED', 'ARCHIVED');

-- CreateTable ProductCategory
CREATE TABLE "ProductCategory" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" "Publication" NOT NULL DEFAULT 'DRAFT',
  "fixture" BOOLEAN NOT NULL DEFAULT false,
  "parentId" UUID,
  "coverId" UUID,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable Product
CREATE TABLE "Product" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "subtitle" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "categoryId" UUID NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" "Publication" NOT NULL DEFAULT 'DRAFT',
  "fixture" BOOLEAN NOT NULL DEFAULT false,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "trending" BOOLEAN NOT NULL DEFAULT false,
  "newArrival" BOOLEAN NOT NULL DEFAULT false,
  "bestSeller" BOOLEAN NOT NULL DEFAULT false,
  "tags" TEXT[],
  "seoTitle" TEXT,
  "seoDescription" TEXT,
  "customisable" BOOLEAN NOT NULL DEFAULT false,
  "customConfig" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable ProductVariant
CREATE TABLE "ProductVariant" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "sku" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "size" TEXT NOT NULL,
  "colour" TEXT NOT NULL,
  "colourHex" CHAR(7) NOT NULL,
  "material" TEXT NOT NULL,
  "priceMinor" INTEGER NOT NULL,
  "discountedPriceMinor" INTEGER,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "printWidthPx" INTEGER,
  "printHeightPx" INTEGER,
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" "Publication" NOT NULL DEFAULT 'DRAFT',
  "fixture" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable ProductImage
CREATE TABLE "ProductImage" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "variantId" UUID,
  "assetId" UUID NOT NULL,
  "alt" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable Inventory
CREATE TABLE "Inventory" (
  "id" UUID NOT NULL,
  "variantId" UUID NOT NULL,
  "onHand" INTEGER NOT NULL DEFAULT 0,
  "reserved" INTEGER NOT NULL DEFAULT 0,
  "reorderPoint" INTEGER NOT NULL DEFAULT 5,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable ProductReview
CREATE TABLE "ProductReview" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "userId" UUID,
  "rating" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "attribution" TEXT NOT NULL,
  "approvedAt" TIMESTAMPTZ(3),
  "hidden" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable WishlistItem
CREATE TABLE "WishlistItem" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable RecentlyViewed
CREATE TABLE "RecentlyViewed" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "viewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RecentlyViewed_pkey" PRIMARY KEY ("id")
);

-- CreateTable CustomerUpload
CREATE TABLE "CustomerUpload" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "storageKey" TEXT NOT NULL,
  "originalFilename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "widthPx" INTEGER NOT NULL,
  "heightPx" INTEGER NOT NULL,
  "sha256" CHAR(64) NOT NULL,
  "purpose" TEXT NOT NULL DEFAULT 'customisation',
  "validationStatus" "UploadStatus" NOT NULL DEFAULT 'READY',
  "validationMessage" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerUpload_pkey" PRIMARY KEY ("id")
);

-- CreateTable SavedCustomisation
CREATE TABLE "SavedCustomisation" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "variantId" UUID NOT NULL,
  "uploadId" UUID,
  "customText" TEXT NOT NULL DEFAULT '',
  "fontFamily" TEXT NOT NULL DEFAULT 'Playfair Display',
  "textColour" CHAR(7) NOT NULL DEFAULT '#171717',
  "cropJson" JSONB NOT NULL,
  "printCheckStatus" "PrintCheckStatus" NOT NULL,
  "printCheckNotes" TEXT NOT NULL,
  "printCheckDetails" JSONB NOT NULL,
  "status" "CustomisationStatus" NOT NULL DEFAULT 'SAVED',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "SavedCustomisation_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "ProductCategory_slug_key" ON "ProductCategory"("slug");
CREATE INDEX "ProductCategory_status_position_id_idx" ON "ProductCategory"("status", "position", "id");
CREATE INDEX "ProductCategory_parentId_idx" ON "ProductCategory"("parentId");
CREATE INDEX "ProductCategory_coverId_idx" ON "ProductCategory"("coverId");

CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
CREATE INDEX "Product_categoryId_status_position_idx" ON "Product"("categoryId", "status", "position");
CREATE INDEX "Product_status_featured_position_idx" ON "Product"("status", "featured", "position");
CREATE INDEX "Product_status_trending_position_idx" ON "Product"("status", "trending", "position");
CREATE INDEX "Product_status_bestSeller_position_idx" ON "Product"("status", "bestSeller", "position");
CREATE INDEX "Product_status_newArrival_position_idx" ON "Product"("status", "newArrival", "position");

CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");
CREATE UNIQUE INDEX "ProductVariant_productId_size_colour_material_key" ON "ProductVariant"("productId", "size", "colour", "material");
CREATE INDEX "ProductVariant_productId_status_position_idx" ON "ProductVariant"("productId", "status", "position");
CREATE INDEX "ProductVariant_priceMinor_idx" ON "ProductVariant"("priceMinor");

CREATE UNIQUE INDEX "ProductImage_productId_position_key" ON "ProductImage"("productId", "position");
CREATE INDEX "ProductImage_productId_position_idx" ON "ProductImage"("productId", "position");
CREATE INDEX "ProductImage_variantId_idx" ON "ProductImage"("variantId");
CREATE INDEX "ProductImage_assetId_idx" ON "ProductImage"("assetId");

CREATE UNIQUE INDEX "Inventory_variantId_key" ON "Inventory"("variantId");
CREATE INDEX "ProductReview_productId_hidden_approvedAt_idx" ON "ProductReview"("productId", "hidden", "approvedAt");

CREATE UNIQUE INDEX "WishlistItem_userId_productId_key" ON "WishlistItem"("userId", "productId");
CREATE INDEX "WishlistItem_userId_createdAt_idx" ON "WishlistItem"("userId", "createdAt");

CREATE UNIQUE INDEX "RecentlyViewed_userId_productId_key" ON "RecentlyViewed"("userId", "productId");
CREATE INDEX "RecentlyViewed_userId_viewedAt_idx" ON "RecentlyViewed"("userId", "viewedAt");

CREATE UNIQUE INDEX "CustomerUpload_storageKey_key" ON "CustomerUpload"("storageKey");
CREATE INDEX "CustomerUpload_userId_createdAt_idx" ON "CustomerUpload"("userId", "createdAt");

CREATE INDEX "SavedCustomisation_userId_productId_createdAt_idx" ON "SavedCustomisation"("userId", "productId", "createdAt");
CREATE INDEX "SavedCustomisation_variantId_idx" ON "SavedCustomisation"("variantId");
CREATE INDEX "SavedCustomisation_uploadId_idx" ON "SavedCustomisation"("uploadId");

-- Foreign Keys
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ProductCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_coverId_fkey" FOREIGN KEY ("coverId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProductCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecentlyViewed" ADD CONSTRAINT "RecentlyViewed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecentlyViewed" ADD CONSTRAINT "RecentlyViewed_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerUpload" ADD CONSTRAINT "CustomerUpload_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedCustomisation" ADD CONSTRAINT "SavedCustomisation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedCustomisation" ADD CONSTRAINT "SavedCustomisation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SavedCustomisation" ADD CONSTRAINT "SavedCustomisation_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SavedCustomisation" ADD CONSTRAINT "SavedCustomisation_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "CustomerUpload"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Check constraints
ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_valid_price"
  CHECK ("priceMinor" >= 0 AND ("discountedPriceMinor" IS NULL OR ("discountedPriceMinor" >= 0 AND "discountedPriceMinor" <= "priceMinor")));
ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_valid_currency"
  CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_valid_hex"
  CHECK ("colourHex" ~ '^#[0-9A-Fa-f]{6}$');
ALTER TABLE "ProductVariant" ADD CONSTRAINT "variant_valid_print_spec"
  CHECK (("printWidthPx" IS NULL AND "printHeightPx" IS NULL) OR ("printWidthPx" > 0 AND "printHeightPx" > 0));
ALTER TABLE "Inventory" ADD CONSTRAINT "inventory_valid_counts"
  CHECK ("onHand" >= 0 AND "reserved" >= 0 AND "reserved" <= "onHand" AND "reorderPoint" >= 0 AND "version" >= 1);
ALTER TABLE "ProductReview" ADD CONSTRAINT "product_review_valid_rating"
  CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "CustomerUpload" ADD CONSTRAINT "upload_valid_size_dims"
  CHECK ("sizeBytes" > 0 AND "widthPx" > 0 AND "heightPx" > 0 AND "sha256" ~ '^[a-f0-9]{64}$');
ALTER TABLE "SavedCustomisation" ADD CONSTRAINT "customisation_valid_hex"
  CHECK ("textColour" ~ '^#[0-9A-Fa-f]{6}$');
