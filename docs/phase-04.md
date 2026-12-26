# Phase 04 | E-commerce, product catalogue and customisation

Preserves the Phase 01 design system/homepage/navigation, Phase 02 photography/portfolio/gallery/About, and Phase 03 authentication/RBAC/audit/account foundation.

## Implemented features

| Area | Implementation |
| --- | --- |
| Product catalogue & discovery | [Shop page](../apps/web/src/features/shop/shop-page.tsx) (`/shop`, `/shop/category/:categorySlug`), [comparison](../apps/web/src/features/shop/compare-page.tsx) (`/shop/compare`), and [catalogue API](../apps/api/src/modules/catalogue/public-router.ts): featured collections, search, category chips, price range filter, size/colour/material variant filters, sorting, pagination, URL-backed filter state, side-by-side comparison (up to 4 items), wishlist toggles, and recently viewed rail. |
| Product details | [Product detail page](../apps/web/src/features/shop/product-detail-page.tsx) (`/shop/products/:productSlug`): multi-image gallery with click-to-zoom lightbox, size/colour/material pickers driving backend price, discounted price, SKU and stock availability, quantity selector clamped to available inventory, approved-only reviews, related & recommended products, wishlist persistence, and `Add to Cart` / `Buy Now` entry points clearly noting Phase 05 checkout. |
| Product customisation studio | [Customise page](../apps/web/src/features/shop/customise-page.tsx) (`/shop/products/:productSlug/customise`): template-based product mockups (`frame`, `album`, `canvas`, `mug`, `poster`, `cushion`), customer photo upload, custom text, font & ink colour selection, zoom/pan/rotation crop controls, variant selector, explicit **screen-preview-only** notice, live estimate + authoritative **server-side print-quality check** (`PASSED` / `WARNING` / `FAILED`), and saved designs list. |
| Account wishlist | [Wishlist page](../apps/web/src/features/shop/wishlist-page.tsx) (`/account/wishlist`): upgraded from Phase 03 pending view to live backend-backed wishlist with remove/view actions. |
| Private uploads & validation | [Customer catalogue router](../apps/api/src/modules/catalogue/customer-router.ts) & [shared helpers](../apps/api/src/modules/catalogue/shared.ts): JPEG/PNG/WebP validation with `sharp` (real format decoding, 200–12000 px bounds, 8 MB limit, EXIF-stripping re-encode, SHA-256 digest), private storage outside `apps/web/public/` (`MEMENTO_PRIVATE_UPLOAD_DIR`), owner-only streaming (`GET /api/v1/uploads/:id/file` with `private, no-store` & `nosniff`), and server-side print-resolution validation on save. |
| Admin catalogue & inventory APIs | [Management router](../apps/api/src/modules/catalogue/management-router.ts): RBAC-protected (`catalog.manage`, `inventory.adjust`), CSRF/Origin-checked, `If-Match` ETag optimistic locking, `X-Change-Reason`, and atomic append-only `AdminActivityLog` writes for `product-categories`, `products`, `product-variants`, and `inventory`. |
| Database & fixtures | [Schema](../apps/api/prisma/schema.prisma), [migration](../apps/api/prisma/migrations/20261225000400_ecommerce_catalogue_customisation/migration.sql), and [catalogue seed](../apps/api/prisma/seed-catalogue.ts) (`npm run db:seed-catalogue`): 6 categories, 12 sample products, variants with example INR pricing/discounts/SKUs/print specs, and inventory states including low-stock and out-of-stock examples. |

## Verification

| Check | Result |
| --- | --- |
| `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run build` | Passed (`exit 0`) |
| `npm run db:migrate` (local dev Postgres on port `55483`) | Passed — migration `20261225000400_ecommerce_catalogue_customisation` applied |
| `npm run test:phase04` ([verify-phase04.mjs](../scripts/verify-phase04.mjs)) | Passed — catalogue search/filter/sort/price/pagination/compare/collections, approved-only reviews, wishlist & recently viewed ownership, upload spoofed-file/tiny-image rejection, private file ownership (`401`/`404`/`200`), server-side print check (`PASSED` vs `FAILED` on low-res and heavy zoom), Admin RBAC + ETag + append-only audit, and **6 routes × 8 viewports (`360`–`1600 px`)** with axe WCAG A/AA checks |
| Accessibility fix | Added explicit `aria-label` attributes to the 4 Shop filter `<select>` controls after axe flagged `select-name` at `1024 px`; rebuilt and reran cleanly |
| Visual spot-check | Reviewed `_shop-1440.png`, `_shop_products_portrait-frame-1440.png`, `_shop_products_portrait-frame_customise-1440.png`, and `_shop-390.png` under `artifacts/phase-04/` |

## Imagery note & limitations

- **Product photography:** Attempted generating two additional 2×2 product contact sheets via the `image-generator` subagent, which returned `HTTP 503: No capacity available for model gemini-nano-banana-3`. Rather than using low-quality, unverified, or external URLs (and preserving the CSP `img-src 'self'` policy), the 12 sample products use the repository's existing realistic local original WebP photography (`frame`, `album`, `canvas`, `mug`, `studio`, `custom`, `wedding`, `couple`, `family`, `portrait`, `birthday`, `engagement`). Dedicated per-SKU product-only photography awaits either image-generator capacity recovery or B2World-supplied brand photography (`D04`, `D05`).
- **Private storage:** Uploads are saved outside `apps/web/public/` with owner-only streaming for local/single-node dev. Production S3-compatible bucket storage awaits B2World credentials (`docs/integrations.md`).
- **Cart, checkout, offers & Razorpay payments:** Intentionally deferred to Phase 05. `Add to Cart` and `Buy Now` display explicit Phase 05 status notices.
- **No production deployment was made.**
