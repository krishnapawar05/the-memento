ALTER TABLE "GalleryAlbum" ADD COLUMN "categorySlug" TEXT;
CREATE INDEX "GalleryAlbum_categorySlug_visibility_status_idx"
  ON "GalleryAlbum"("categorySlug", "visibility", "status");
ALTER TABLE "GalleryAlbum" ADD CONSTRAINT "gallery_category_override"
  CHECK ("categorySlug" IS NULL OR "categorySlug" IN ('events', 'product-photography'));
