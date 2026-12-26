# Product storefront revision R2

R2 supersedes the four-item homepage and general contact link in [R1](storefront-revision.md). The staff role conflict and remaining provider decisions in R1 stay open. The [Photojaanic](https://www.photojaanic.com/) navigation review informed category discovery and price visibility. This storefront uses original compositions, generated photographs, Inter product typography and the PRD palette.

## Preview data

Run the root production build, migrate an isolated development PostgreSQL database, enable MEMENTO_SHOW_FIXTURES=true outside production and run npm run db:seed followed by npm run db:seed-catalogue. Use npm start for the combined application. The seed retains the original 12 fixture identities, adds 38 and upgrades old fixture covers. It does not delete additional records to force a count. Use a clean preview database for exact acceptance counts. Never seed business databases.

| Collection | Slug | Initial items |
| --- | --- | ---: |
| Personalised Photo Frames | photo-frames | 5 |
| Wedding Photo Albums | photo-albums | 5 |
| Canvas Wall Art | canvas-prints | 5 |
| Photo Mugs | photo-mugs | 5 |
| Photo Cushions | photo-cushions | 5 |
| Customised Posters & Photo Prints | wall-art | 5 |
| Collage Frames | collage-frames | 5 |
| Personalised Calendars | calendars | 5 |
| Custom Photo Books | photo-books | 5 |
| Couple, Birthday & Anniversary Gifts | personalised-gifts | 5 |

The frames collection serves as the featured row. Every item occurs once. Commercial data, dimensions, discounts, availability and imagery are development examples requiring business review. The new product and category images are original generated product photography, individually cropped into 240 and 480 pixel WebP files in apps/web/public/images. The three hero sources have responsive 480, 900 and 1500 pixel variants. The hero starts paused for reduced motion. It also supports swipe and manual navigation.

## Publishing and purchasing

GET /api/v1/storefront returns groups of published categories with eligible products, ordered by category position then featured flag and product position. It requires a published variant and rights-cleared product image. Prices and discount information are computed by the existing catalogue mapper. Production excludes fixtures. The homepage revalidates on mount, focus, visibility restoration and every 60 seconds while visible. An empty collection stays hidden. There is no fixed public product count.

The Admin Products screen loads the existing paginated catalogue and allows name and status edits. The existing PUT endpoint enforces catalog.manage, CSRF, version and reason checks and records the mutation in the audit transaction. Variant setup and image ingestion are separate from this publishing control. GET /api/v1/admin/inventory now supports page and returns nextPage after 50 entries. No schema change is required.

Guest wishlisting opens login. Authenticated users use the existing wishlist API. Customise Now opens the product editor. Direct cart actions use the displayed variant with guest storage or the customer cart API. The header tracks cart changes. Track orders links to customer order history. Offers, rewards, photography, gallery, portfolio and AI Studio remain separate destinations.

## Bulk orders

POST /api/v1/contact-enquiries accepts an optional bulk object with product, positive integer quantity and ISO eventDate alongside name, email, optional phone, topic and message. The server validates these fields and writes an OPEN ContactEnquiry with a dedicated subject and the structured details formatted into its message. This is an enquiry, with no payment, discount, minimum volume, order creation, outbound notification or delivery promise.

## Railway preview

Follow the [isolated preview setup](storefront-revision.md#railway-client-preview). The preview guard blocks API writes, including quotes and staff edits. Test those locally against isolated data. Before sharing a remote preview, confirm the expected ten groups, 50 distinct products, media and /api/v1/health/ready on its actual HTTPS domain. No Railway deployment is claimed.

## Verification evidence

Passed type checking, ESLint and npm run build. The local tests below use Chrome. All listed browser rows passed at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 CSS pixels.

| Command | Pages and coverage |
| --- | --- |
| npm run test:phase01 | Home, all three banners, category anchor, guest cart count, quote inputs, search to album detail, photography listing. axe on home and mobile quote dialog. Newsletter success intercepted in test only. |
| npm run test:phase04 | Catalogue, frames category, comparison, portrait frame details, personalisation and wishlist with axe. Admin Products overflow checks and isolated staff edit. Includes backend quote validation and persistence, upload, audit and role checks. |
| node scripts/verify-store-preview.mjs | Local preview readiness, write denial, autoplay, pause, touch swipe, guest wishlist login and equal heights across all three banners. Checks wedding service, portfolio, project, gallery, album, about, prints, frame editor, album details and contact for horizontal overflow. |

Screenshots and matrix results are under artifacts/phase-01 and artifacts/phase-04. Manual inspection covered the full desktop page and representative mobile and tablet views. No physical-device, provider or live Railway verification.
