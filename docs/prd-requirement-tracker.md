> **Customer review** See [PRD §§2–3 coverage and remaining launch work](customer-acceptance.md) for the 28 page groups, imagery, verification and dependencies.

> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

> **Current scope** See the [storefront revision](storefront-revision.md) for the product-first homepage and the revised requirement for equal Admin and Super Admin permissions. Runtime permission changes are deferred.

# PRD requirement tracker

Source: [THE MEMENTO PRD](<../THE MEMENTO – AI-Powered Photography, Personalised Products & E-Commerce Platform.pdf>). Each row has a stable section-based ID, planned phase, design location and verification plan. The [roadmap](implementation-plan.md#feature-wise-roadmap) tracks delivery order. [Open decisions](decisions.md) tracks approvals and inputs.

**Proposed** means the design covers the requirement and application code is pending. **Documented** means a Phase 00 proposal exists. **Not run** means verification is planned. During implementation, append the actual code location and evidence or blocker to each applicable row and update the implementation and verification states separately.

## PRD §1

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 01.01 | Functional frontend, backend, database, auth and APIs | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.02 | Single-vendor commerce | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.03 | Photography and booking | 01–14 | [Design](architecture.md) | Implemented and tested (live Razorpay advance pending `D07`) | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.04 | Photo-product shopping and personalisation | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.05 | AI generation | 01–14 | [Design](architecture.md) | Awaiting external credentials or approval (`OPENAI_API_KEY`, `D10`; local `sharp` editing active) | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.06 | Galleries and portfolio | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.07 | Reviews and feedback | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.08 | Promotions and coupons | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.09 | Coin, video and game rewards | 01–14 | [Design](architecture.md) | Implemented and tested (dev rate defaults pending approval) | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.10 | Verified payments and orders | 01–14 | [Design](architecture.md) | Awaiting external credentials or approval (`RAZORPAY_*`, `D07`; COD & adapter tested) | [Phase 14 regression](phase-14.md#regression-testing) |
| 01.11 | Admin and Super Admin dashboards | 01–14 | [Design](architecture.md) | Implemented and tested | [Phase 14 regression](phase-14.md#regression-testing) |

## PRD §2

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 02.01 | Premium photography and luxury gifting | 01–02 | [Design](ui-ux-guidelines.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.02 | Modern editorial layouts, spacing and hierarchy | 01–02 | [Design](ui-ux-guidelines.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.03 | Exact five-colour palette | 01–02 | [Design](ui-ux-guidelines.md), [Tokens and styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.04 | Playfair Display or Cormorant and Inter | 01–02 | [Design](ui-ux-guidelines.md), [Tokens and styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.05 | Product cards and galleries | 01–02 | [Design](ui-ux-guidelines.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.06 | Restrained smooth transitions | 01–02 | [Design](ui-ux-guidelines.md), [Tokens and styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.07 | Interactive previews | 01–02 | [Design](ui-ux-guidelines.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.08 | Clean navigation | 01–14 | [Design](ui-ux-guidelines.md), [Header](../apps/web/src/app/header.tsx) | Implemented & tested (upgraded SearchDialog to live API search) | [Phase 14 review](phase-14.md#7-post-phase-14-review-fixes) |
| 02.09 | Device responsiveness | 01–02 | [Design](ui-ux-guidelines.md), [Tokens and styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 02.10 | Rights-cleared realistic photography and original product imagery | 01–02 | [Design](ui-ux-guidelines.md), [Preview image provenance](phase-01.md#image-provenance) | Preview imagery supplied. Full catalogue and asset approval pending. | [Phase 01 browser checks](phase-01.md#verification) |
| 02.11 | Wedding, couple, family, baby, portrait, studio and relevant products | 01–02 | [Design](ui-ux-guidelines.md), [Preview image provenance](phase-01.md#image-provenance) | Preview imagery supplied. Full catalogue and asset approval pending. | [Phase 01 browser checks](phase-01.md#verification) |
| 02.12 | No broken imagery, unrelated assets or generic placeholders | 01–02 | [Design](ui-ux-guidelines.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |

## PRD §3

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 03.01 | Consistent navigation and footer | 01–02 | [Design](sitemap.md), [Shared shell](../apps/web/src/app/app.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 03.02 | Home hero, services, products, offers, gallery and testimonials | 01–02 | [Design](sitemap.md), [Homepage](../apps/web/src/features/home/home-page.tsx) | Homepage implemented. Approved offer and testimonial content pending. | [Phase 01 browser checks](phase-01.md#verification) |
| 03.03 | About brand, team and studio | 02 | [Design](sitemap.md), [About page](../apps/web/src/features/photography/about.tsx) | Layout and API complete. Approved studio information and team profiles pending. | [Phase 02 verification](phase-02.md#verification) |
| 03.04 | Photography Services | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 03.05 | Service Details packages, prices, features and booking entry | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Service detail and booking entry implemented. Approved packages and booking submission pending. | [Phase 02 verification](phase-02.md#verification) |
| 03.06 | Portfolio categories/projects | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 03.07 | Public and authorised gallery entry | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Public gallery implemented. Authorised customer gallery pending. | [Phase 02 verification](phase-02.md#verification) |
| 03.08 | Shop catalogue and filters | 02–04 | [Design](sitemap.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 03.09 | Product details, images, price, variants and customisation | 02–04 | [Design](sitemap.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 03.10 | Wishlist | 02–04 | [Design](sitemap.md), [Wishlist page](../apps/web/src/features/shop/wishlist-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 03.11 | Contact form, WhatsApp and details | 02–08 | [Design](sitemap.md), [Contact page](../apps/web/src/features/community/support-pages.tsx) | Implemented in Phase 08 (WhatsApp number & studio address pending B2World approval) | [Phase 08 verification](phase-08.md#verification) |
| 03.12 | FAQ | 02–08 | [Design](sitemap.md), [FAQ page](../apps/web/src/features/community/support-pages.tsx) | Implemented in Phase 08 (API-backed; approved entries pending) | [Phase 08 verification](phase-08.md#verification) |
| 03.13 | Privacy, terms, shipping and refund pages | 02–08 | [Design](sitemap.md), [Policy page](../apps/web/src/features/community/policy-page.tsx) | Structured draft outlines pending legal sign-off (`D06`, `D09`) | [Phase 08 verification](phase-08.md#verification) |
| 03.14 | Secure Login/Register | 01–03 | [Design](sitemap.md), [Auth pages](../apps/web/src/features/auth/auth-pages.tsx) | Implemented in Phase 03 (email delivery pending provider) | [Phase 03 verification](phase-03.md#verification) |
| 03.15 | My Account profile, addresses and settings | 01–03 | [Design](sitemap.md), [Account pages](../apps/web/src/features/account/account-pages.tsx) | Implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 03.16 | Customisation upload, text and preview | 03–04 | [Design](sitemap.md), [Customiser](../apps/web/src/features/shop/customise-page.tsx) | Implemented in Phase 04 (private upload & print check) | [Phase 04 verification](phase-04.md#verification) |
| 03.17 | Offers and coupon codes | 03–10 | [Design](sitemap.md), [Offers page](../apps/web/src/features/marketing/offers-page.tsx) | Implemented in Phase 10 (live countdowns & stacking) | [Phase 10 verification](phase-10.md#verification) |
| 03.18 | Cart add/remove/update | 03–05 | [Design](sitemap.md), [Cart page](../apps/web/src/features/commerce/cart-page.tsx) | Implemented in Phase 05 (DB cart + guest merge) | [Phase 05 verification](phase-05.md#verification) |
| 03.19 | Checkout address, delivery, discounts and payment | 03–05 | [Design](sitemap.md), [Checkout page](../apps/web/src/features/commerce/checkout-page.tsx) | Implemented in Phase 05 (Razorpay keys pending; COD active) | [Phase 05 verification](phase-05.md#verification) |
| 03.20 | Payment Status success/pending/failure | 03–05 | [Design](sitemap.md), [Payment status](../apps/web/src/features/commerce/payment-status-page.tsx) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 03.21 | My Orders history and tracking | 03–05 | [Design](sitemap.md), [Orders pages](../apps/web/src/features/commerce/orders-pages.tsx) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 03.22 | My Bookings | 04–06 | [Design](sitemap.md), [My bookings](../apps/web/src/features/photography/my-bookings-pages.tsx) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 03.23 | My Gallery saved, uploaded and authorised photos | 04–08 | [Design](sitemap.md), [My Gallery](../apps/web/src/features/community/my-gallery-pages.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 03.24 | AI Product Studio | 05–07 | [Design](sitemap.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 (local editing active; AI API key pending) | [Phase 07 verification](phase-07.md#verification) |
| 03.25 | Rewards | 06–09 | [Design](sitemap.md), [Rewards page](../apps/web/src/features/rewards/rewards-overview-page.tsx) | Implemented in Phase 09 (configurable dev defaults) | [Phase 09 verification](phase-09.md#verification) |
| 03.26 | Games | 06–09 | [Design](sitemap.md), [Games page](../apps/web/src/features/rewards/games-page.tsx) | All 5 PRD games implemented server-authoritatively | [Phase 09 verification](phase-09.md#verification) |
| 03.27 | Watch & Earn | 06–09 | [Design](sitemap.md), [Watch & Earn](../apps/web/src/features/rewards/watch-earn-page.tsx) | Implemented with server-verified duration | [Phase 09 verification](phase-09.md#verification) |
| 03.28 | My Coins | 06–09 | [Design](sitemap.md), [My Coins](../apps/web/src/features/rewards/my-coins-page.tsx) | Implemented with append-only ledger | [Phase 09 verification](phase-09.md#verification) |
| 03.29 | Feedback & Reviews | 06–08 | [Design](sitemap.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |

## PRD §4

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 04.01 | Select product type | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 (12 types) | [Phase 07 verification](phase-07.md#verification) |
| 04.02 | Upload photo as required | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 (private uploads) | [Phase 07 verification](phase-07.md#verification) |
| 04.03 | Custom prompt | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.04 | Prompt examples for wedding frame, couple poster, birthday collage, family canvas and album | 05–07 | [Design](api-specifications.md), [Studio shared](../apps/api/src/modules/studio/shared.ts) | Implemented in Phase 07 (all 5 PRD prompts) | [Phase 07 verification](phase-07.md#verification) |
| 04.05 | Support frame, album, canvas, mug, cushion, poster, calendar, photo book and occasion gift categories subject to confirmed catalogue | 05–07 | [Design](api-specifications.md), [Studio shared](../apps/api/src/modules/studio/shared.ts) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.06 | Select design/style and generate | 05–07 | [Design](api-specifications.md), [Studio router](../apps/api/src/modules/studio/router.ts) | Implemented; external AI key pending (`D10`) | [Phase 07 verification](phase-07.md#verification) |
| 04.07 | Preview and edit | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.08 | Choose size/material/quantity | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.09 | Add to cart and pay | 05–07 | [Design](api-specifications.md), [Commerce router](../apps/api/src/modules/commerce/cart-checkout-router.ts) | Integrated with cart & order snapshots | [Phase 07 verification](phase-07.md#verification) |
| 04.10 | Text-to-image where supported | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | OpenAI adapter wired; key pending (`D10`) | [Phase 07 verification](phase-07.md#verification) |
| 04.11 | Image-to-image | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Gated on `OPENAI_API_KEY` (`D10`) | [Phase 07 verification](phase-07.md#verification) |
| 04.12 | Enhancement | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Live local `sharp` enhancement implemented | [Phase 07 verification](phase-07.md#verification) |
| 04.13 | Background removal | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Gated on provider key; specialist noted | [Phase 07 verification](phase-07.md#verification) |
| 04.14 | Background replacement | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Gated on provider key (`D10`) | [Phase 07 verification](phase-07.md#verification) |
| 04.15 | Crop/resize | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Live local `sharp` crop/resize implemented | [Phase 07 verification](phase-07.md#verification) |
| 04.16 | Presets | 05–07 | [Design](api-specifications.md), [Studio shared](../apps/api/src/modules/studio/shared.ts) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.17 | Style selection | 05–07 | [Design](api-specifications.md), [Studio shared](../apps/api/src/modules/studio/shared.ts) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.18 | Generated preview | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.19 | Regenerate | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.20 | Save design | 05–07 | [Design](api-specifications.md), [Studio router](../apps/api/src/modules/studio/router.ts) | Implemented in Phase 07 (private storage) | [Phase 07 verification](phase-07.md#verification) |
| 04.21 | Download preview | 05–07 | [Design](api-specifications.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Implemented in Phase 07 (owner-only) | [Phase 07 verification](phase-07.md#verification) |
| 04.22 | Add generated design to cart | 05–07 | [Design](api-specifications.md), [Commerce router](../apps/api/src/modules/commerce/cart-checkout-router.ts) | Implemented & order-snapshot verified | [Phase 07 verification](phase-07.md#verification) |
| 04.23 | Approved API and backend keys | 05–07 | [Design](api-specifications.md), [Provider adapter](../apps/api/src/modules/studio/provider.ts) | Server-side env-only keys | [Phase 07 verification](phase-07.md#verification) |
| 04.24 | Usage limits | 05–07 | [Design](api-specifications.md), [Studio router](../apps/api/src/modules/studio/router.ts) | Per-user & global daily quotas enforced | [Phase 07 verification](phase-07.md#verification) |
| 04.25 | Upload validation | 05–07 | [Design](api-specifications.md), [Uploads API](../apps/api/src/modules/catalogue/customer-router.ts) | Reuses Phase 04 `sharp` validation | [Phase 07 verification](phase-07.md#verification) |
| 04.26 | Generation history | 05–07 | [Design](api-specifications.md), [Studio router](../apps/api/src/modules/studio/router.ts) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 04.27 | Validate dimensions and print quality separately from preview before accepting an order | 05–07 | [Design](api-specifications.md), [Studio router](../apps/api/src/modules/studio/router.ts) | Enforced on generation & cart add | [Phase 07 verification](phase-07.md#verification) |

## PRD §5

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 05.01 | Wedding, pre-wedding, engagement, birthday, maternity, baby, family, couple, portrait, fashion, corporate and custom categories | 02–04 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 05.02 | Service selection | 02–04 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 05.03 | Packages and prices | 02–04 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Pricing and features supported. Development fixture shown until approval. | [Phase 02 verification](phase-02.md#verification) |
| 05.04 | Preferred date/time | 04–06 | [Design](database-design.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.05 | Location and requirements | 04–06 | [Design](database-design.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.06 | Reference uploads | 04–06 | [Design](database-design.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 (private uploads) | [Phase 06 verification](phase-06.md#verification) |
| 05.07 | Add-on services | 02–06 | [Design](database-design.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 (selection & totals) | [Phase 06 verification](phase-06.md#verification) |
| 05.08 | Advance or full payment | 04–06 | [Design](database-design.md), [Bookings API](../apps/api/src/modules/bookings/router.ts) | Implemented; Razorpay keys pending (`D07`) | [Phase 06 verification](phase-06.md#verification) |
| 05.09 | Booking confirmation | 04–06 | [Design](database-design.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.10 | Status tracking | 04–06 | [Design](database-design.md), [My bookings](../apps/web/src/features/photography/my-bookings-pages.tsx) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.11 | Admin create/update packages and prices | 02–06 | [Design](database-design.md), [Staff APIs](../apps/api/src/modules/photography/management-router.ts) | Permission-protected package management API implemented | [Phase 02 verification](phase-02.md#verification) |
| 05.12 | Manage available dates and time slots | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.13 | Approve/reject bookings | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.14 | Update status | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.15 | Customer enquiry management | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.16 | Offline bookings | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.17 | Record payments and refunds | 04–06 | [Design](database-design.md), [Booking admin API](../apps/api/src/modules/bookings/management-router.ts) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 05.18 | Prevent confirmed double booking | 04–06 | [Design](database-design.md), [Migration](../apps/api/prisma/migrations/20261225000600_photography_bookings/migration.sql) | Enforced by partial unique DB index + Serializable tx | [Phase 06 verification](phase-06.md#verification) |

## PRD §6

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 06.01 | Product name and description | 02–04 | [Design](database-design.md), [Catalogue](../apps/api/src/modules/catalogue/public-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.02 | Category | 02–04 | [Design](database-design.md), [Catalogue](../apps/api/src/modules/catalogue/public-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.03 | Multiple images | 02–04 | [Design](database-design.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 (zoom lightbox) | [Phase 04 verification](phase-04.md#verification) |
| 06.04 | Price and discounted price | 02–04 | [Design](database-design.md), [Catalogue](../apps/api/src/modules/catalogue/public-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.05 | Size and colour variants | 02–04 | [Design](database-design.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.06 | Material and custom options | 02–04 | [Design](database-design.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.07 | Stock | 02–04 | [Design](database-design.md), [Management API](../apps/api/src/modules/catalogue/management-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.08 | SKU | 02–04 | [Design](database-design.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.09 | Product status | 02–04 | [Design](database-design.md), [Catalogue](../apps/api/src/modules/catalogue/public-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.10 | Featured/trending | 02–04 | [Design](database-design.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.11 | Tags | 02–04 | [Design](database-design.md), [Catalogue](../apps/api/src/modules/catalogue/public-router.ts) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.12 | SEO title and description | 02–04 | [Design](database-design.md), [Schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.13 | Wishlist | 02–04 | [Design](database-design.md), [Wishlist page](../apps/web/src/features/shop/wishlist-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.14 | Comparison | 02–04 | [Design](database-design.md), [Compare page](../apps/web/src/features/shop/compare-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.15 | Recently viewed | 02–04 | [Design](database-design.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.16 | Related products | 02–04 | [Design](database-design.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.17 | Search | 02–04 | [Design](database-design.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.18 | Category and price filters | 02–04 | [Design](database-design.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.19 | Sort | 02–04 | [Design](database-design.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.20 | Cart add/remove/quantity | 03–05 | [Design](api-specifications.md), [Commerce API](../apps/api/src/modules/commerce/cart-checkout-router.ts) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 06.21 | Buy now | 03–05 | [Design](api-specifications.md), [Product detail](../apps/web/src/features/shop/product-detail-page.tsx) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 06.22 | Upload photos | 03–04 | [Design](api-specifications.md), [Uploads API](../apps/api/src/modules/catalogue/customer-router.ts) | Implemented in Phase 04 (private storage & validation) | [Phase 04 verification](phase-04.md#verification) |
| 06.23 | Custom text | 03–04 | [Design](api-specifications.md), [Customiser](../apps/web/src/features/shop/customise-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 06.24 | Preview before purchase | 03–04 | [Design](api-specifications.md), [Customiser](../apps/web/src/features/shop/customise-page.tsx) | Implemented in Phase 04 (preview + print check) | [Phase 04 verification](phase-04.md#verification) |
| 06.25 | Order history | 03–05 | [Design](api-specifications.md), [Orders pages](../apps/web/src/features/commerce/orders-pages.tsx) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 06.26 | Tracking | 03–05 | [Design](api-specifications.md), [Orders pages](../apps/web/src/features/commerce/orders-pages.tsx) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 06.27 | Percentage discount | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 06.28 | Flat discount | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 06.29 | First order offers | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 06.30 | Festival offers | 03–10 | [Design](api-specifications.md), [Offers API](../apps/api/src/modules/marketing/router.ts) | Implemented via `CampaignKind.FESTIVAL` | [Phase 10 verification](phase-10.md#verification) |
| 06.31 | Limited-time offers | 03–10 | [Design](api-specifications.md), [Offers page](../apps/web/src/features/marketing/offers-page.tsx) | Implemented with server-synced countdowns | [Phase 10 verification](phase-10.md#verification) |
| 06.32 | Product-specific offers | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented via `productIds` scoping | [Phase 10 verification](phase-10.md#verification) |
| 06.33 | Category-specific offers | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented via `categoryIds` scoping | [Phase 10 verification](phase-10.md#verification) |
| 06.34 | Coupon code | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Implemented with stacking & reversal | [Phase 10 verification](phase-10.md#verification) |
| 06.35 | Minimum cart | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Enforced server-side | [Phase 10 verification](phase-10.md#verification) |
| 06.36 | Maximum discount | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Enforced server-side | [Phase 10 verification](phase-10.md#verification) |
| 06.37 | Expiry | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Enforced server-side | [Phase 10 verification](phase-10.md#verification) |
| 06.38 | Usage limits | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Global & per-user limits race-verified | [Phase 10 verification](phase-10.md#verification) |
| 06.39 | Customer-specific offers | 03–10 | [Design](api-specifications.md), [Pricing](../apps/api/src/modules/commerce/pricing.ts) | Visibility & checkout restricted | [Phase 10 verification](phase-10.md#verification) |
| 06.40 | Admin and Super Admin create, edit, activate, deactivate and schedule offers | 03 | [Design](api-specifications.md) | Proposed | Not run — Commerce E2E and race checks |
| 06.41 | Recommended products | 07 | [Design](sitemap.md) | Proposed | Not run — Storefront merchandising |

## PRD §7

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 07.01 | Earn from verified video, games, purchases, approved feedback/reviews, campaigns, Admin rewards and referrals if enabled | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Implemented in Phase 09 (referral toggle off by default) | [Phase 09 verification](phase-09.md#verification) |
| 07.02 | Display eligible videos and reward before watching | 06–09 | [Design](database-design.md), [Watch & Earn](../apps/web/src/features/rewards/watch-earn-page.tsx) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.03 | Track and verify completion before awarding, never on open | 06–09 | [Design](database-design.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Enforced via wall-clock + heartbeat check | [Phase 09 verification](phase-09.md#verification) |
| 07.04 | Maintain reward history | 06–09 | [Design](database-design.md), [My Coins](../apps/web/src/features/rewards/my-coins-page.tsx) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.05 | Daily earning limits | 06–09 | [Design](database-design.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Enforced server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.06 | Prevent fraudulent or repeated claims | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Unique idempotency/claim keys & strict schemas | [Phase 09 verification](phase-09.md#verification) |
| 07.07 | Spin Wheel | 06–09 | [Design](database-design.md), [Games](../apps/api/src/modules/rewards/games.ts) | Implemented server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.08 | Scratch Card | 06–09 | [Design](database-design.md), [Games](../apps/api/src/modules/rewards/games.ts) | Implemented server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.09 | Daily Check-in | 06–09 | [Design](database-design.md), [Games](../apps/api/src/modules/rewards/games.ts) | Implemented server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.10 | Memory Matching | 06–09 | [Design](database-design.md), [Games](../apps/api/src/modules/rewards/games.ts) | Implemented server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.11 | Quiz | 06–09 | [Design](database-design.md), [Games](../apps/api/src/modules/rewards/games.ts) | Implemented server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.12 | Show game rewards | 06–09 | [Design](database-design.md), [Games page](../apps/web/src/features/rewards/games-page.tsx) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.13 | Daily play limits | 06–09 | [Design](database-design.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Enforced server-side | [Phase 09 verification](phase-09.md#verification) |
| 07.14 | Record every reward transaction | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.15 | Prevent duplicate game claims | 06–09 | [Design](database-design.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Enforced via session status + unique key | [Phase 09 verification](phase-09.md#verification) |
| 07.16 | Backend reward validation | 06–09 | [Design](database-design.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Strict Zod rejects client reward tampering | [Phase 09 verification](phase-09.md#verification) |
| 07.17 | Enable or disable individual games | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Configured via `activeGames` | [Phase 09 verification](phase-09.md#verification) |
| 07.18 | Available balance, earned, redeemed and expired totals | 06–09 | [Design](database-design.md), [My Coins](../apps/web/src/features/rewards/my-coins-page.tsx) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.19 | Transaction history, source, date/time | 06–09 | [Design](database-design.md), [My Coins](../apps/web/src/features/rewards/my-coins-page.tsx) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.20 | Coins for eligible purchases | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Wired into `settleIntentPaid` | [Phase 09 verification](phase-09.md#verification) |
| 07.21 | Configurable Super Admin exchange rate | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Restricted to `settings.restricted` | [Phase 09 verification](phase-09.md#verification) |
| 07.22 | Configure earning and daily limits | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Implemented with audit logging | [Phase 09 verification](phase-09.md#verification) |
| 07.23 | Minimum redemption and max coins per order | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Enforced on quote & checkout | [Phase 09 verification](phase-09.md#verification) |
| 07.24 | Configure expiry | 06–09 | [Design](database-design.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Implemented & verified | [Phase 09 verification](phase-09.md#verification) |
| 07.25 | Credit/debit with reason | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Reason + idempotency + audit required | [Phase 09 verification](phase-09.md#verification) |
| 07.26 | View wallets and reports | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Wallet API implemented | [Phase 09 verification](phase-09.md#verification) |
| 07.27 | Enable/disable activities | 06–09 | [Design](database-design.md), [Rewards admin](../apps/api/src/modules/rewards/management-router.ts) | Implemented in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 07.28 | Append transaction for every balance change | 06–09 | [Design](database-design.md), [Migration](../apps/api/prisma/migrations/20261225000900_rewards_coins_games/migration.sql) | Enforced via Serializable ledger + CHECKs | [Phase 09 verification](phase-09.md#verification) |

## PRD §8

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 08.01 | Wedding, pre-wedding, event, portrait, family, baby and product gallery categories and featured projects | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.02 | Category filters | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.03 | Grid and masonry | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.04 | Fullscreen lightbox | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.05 | Pagination or lazy loading | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.06 | Optional video gallery | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Captioned native video display supported. Approved footage pending. | [Phase 02 integration status](phase-02.md#content-and-configuration) |
| 08.07 | Social sharing | 02 | [Design](sitemap.md), [Photography pages](../apps/web/src/features/photography) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 08.08 | Private links | 04–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Implemented in Phase 08 (digest-only token storage) | [Phase 08 verification](phase-08.md#verification) |
| 08.09 | Authentication or secure token | 04–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.10 | Download controls | 04–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Implemented in Phase 08 (`403` / `private, no-store`) | [Phase 08 verification](phase-08.md#verification) |
| 08.11 | Favourites | 04–08 | [Design](role-permissions.md), [My Gallery](../apps/web/src/features/community/my-gallery-pages.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.12 | Album organisation | 04–08 | [Design](role-permissions.md), [My Gallery](../apps/web/src/features/community/my-gallery-pages.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.13 | Expiry for share links | 04–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Implemented in Phase 08 (expiring & revocable) | [Phase 08 verification](phase-08.md#verification) |
| 08.14 | Admin access management | 04–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Grant/revoke API with audit log implemented | [Phase 08 verification](phase-08.md#verification) |
| 08.15 | No private photos disclosed publicly without consent | 02–08 | [Design](role-permissions.md), [Private gallery API](../apps/api/src/modules/community/private-gallery-router.ts) | Enforced with owner/grant checks & consent field | [Phase 08 verification](phase-08.md#verification) |
| 08.16 | Star ratings | 06–08 | [Design](role-permissions.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.17 | Written feedback | 06–08 | [Design](role-permissions.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.18 | Product reviews | 06–08 | [Design](role-permissions.md), [Feedback API](../apps/api/src/modules/community/router.ts) | Implemented in Phase 08 (submission & moderation) | [Phase 08 verification](phase-08.md#verification) |
| 08.19 | Service reviews | 02–08 | [Design](role-permissions.md), [Feedback API](../apps/api/src/modules/community/router.ts) | Implemented in Phase 08 (submission, moderation & display) | [Phase 08 verification](phase-08.md#verification) |
| 08.20 | Optional photos | 06–08 | [Design](role-permissions.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Private `review_attachment` uploads wired | [Phase 08 verification](phase-08.md#verification) |
| 08.21 | Suggestions | 06–08 | [Design](role-permissions.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.22 | Complaints | 06–08 | [Design](role-permissions.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 08.23 | Approve, reject, hide or respond | 06–08 | [Design](role-permissions.md), [Feedback API](../apps/api/src/modules/community/router.ts) | Moderation API + audit log implemented | [Phase 08 verification](phase-08.md#verification) |
| 08.24 | Show approved testimonials on homepage and related pages | 02–08 | [Design](role-permissions.md), [App](../apps/web/src/app/app.tsx) | Homepage, product & service pages connected to approved-only APIs | [Phase 08 verification](phase-08.md#verification) |

## PRD §9

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 09.01 | Dashboard customers, total/pending/completed orders and revenue | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.02 | Total/pending bookings | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.03 | Products and low stock | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.04 | Active offers | 02–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.05 | Coins issued/redeemed | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.06 | AI generations | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.07 | Customer feedback | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.08 | Payment reports | 07–11 | [Design](sitemap.md), [Admin overview](../apps/web/src/features/admin/admin-overview.tsx) | Implemented with real DB aggregates | [Phase 11 verification](phase-11.md#verification) |
| 09.09 | Reports and analytics | 07–11 | [Design](sitemap.md), [Admin analytics](../apps/web/src/features/admin/admin-cms-modules.tsx) | Accessible bar charts & live SQL groups | [Phase 11 verification](phase-11.md#verification) |
| 09.10 | Notifications | 07–11 | [Design](sitemap.md), [Admin API](../apps/api/src/modules/admin/router.ts) | In-app notifications; outbound pending (`D13`) | [Phase 11 verification](phase-11.md#verification) |
| 09.11 | Product management | 02–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.12 | Category management | 02–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.13 | Gallery management | 02–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.14 | Homepage content | 02–11 | [Design](sitemap.md), [Admin API](../apps/api/src/modules/admin/router.ts) | Draft/Published workflow verified | [Phase 11 verification](phase-11.md#verification) |
| 09.15 | Banners | 02–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Scheduled publishing verified | [Phase 11 verification](phase-11.md#verification) |
| 09.16 | FAQ | 02–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Implemented with audit logging | [Phase 11 verification](phase-11.md#verification) |
| 09.17 | Contact enquiries | 02–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Implemented with status API | [Phase 11 verification](phase-11.md#verification) |
| 09.18 | Website settings/announcements | 02–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Tax/currency gated to Super Admin | [Phase 11 verification](phase-11.md#verification) |
| 09.19 | Edit headings, descriptions, images, testimonials and contact details without code | 02–11 | [Design](sitemap.md), [Admin API](../apps/api/src/modules/admin/router.ts) | Implemented via CMS & settings APIs | [Phase 11 verification](phase-11.md#verification) |
| 09.20 | Publish/approval before changes go live | 02–11 | [Design](sitemap.md), [Admin API](../apps/api/src/modules/admin/router.ts) | Draft excluded from public APIs | [Phase 11 verification](phase-11.md#verification) |
| 09.21 | Order management | 03–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.22 | Coupon/offer management | 03–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.23 | Payments | 03–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.24 | Refunds | 03–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.25 | Admin product details and pricing updates | 03–11 | [Design](sitemap.md), [Catalogue admin](../apps/api/src/modules/catalogue/management-router.ts) | Protected APIs & dashboard view | [Phase 11 verification](phase-11.md#verification) |
| 09.26 | Photography services and packages | 04–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.27 | Booking management | 04–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.28 | Customer management and broad operational access | 01–11 | [Design](role-permissions.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Staff accounts protected | [Phase 11 verification](phase-11.md#verification) |
| 09.29 | AI generator settings | 05–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.30 | Feedback and review management | 06–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Approve/hide/reject UI & API | [Phase 11 verification](phase-11.md#verification) |
| 09.31 | Coin management | 06–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Reason-required wallet adjustment | [Phase 11 verification](phase-11.md#verification) |
| 09.32 | Watch & Earn management | 06–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.33 | Game management | 06–11 | [Design](sitemap.md), [Admin modules](../apps/web/src/features/admin/admin-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 09.34 | Testimonials management | 06–11 | [Design](sitemap.md), [Admin CMS](../apps/web/src/features/admin/admin-cms-modules.tsx) | Implemented in Phase 11 | [Phase 11 verification](phase-11.md#verification) |

## PRD §10

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 10.01 | Separate highest-access Super Admin dashboard | 01–12 | [Design](role-permissions.md), [Super Admin console](../apps/web/src/features/super-admin/super-admin-page.tsx) | Complete governance console in Phase 12 | [Phase 12 verification](phase-12.md#verification) |
| 10.02 | Admin operational control and reporting | 01–03 | [Design](role-permissions.md), [Portal pages](../apps/web/src/features/account/portal-pages.tsx) | Auth-gated Admin shell & overview API implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.03 | Super Admin manages Admin accounts, roles and restricted settings | 01–03 | [Design](role-permissions.md), [Governance API](../apps/api/src/modules/access/governance-router.ts) | Admin create/deactivate & restricted settings API implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.04 | Ordinary Admin cannot manage Super Admin accounts | 01–03 | [Design](role-permissions.md), [Governance API](../apps/api/src/modules/access/governance-router.ts) | Enforced server-side in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.05 | Important changes append audit entries | 01–03 | [Design](role-permissions.md), [Audit writer](../apps/api/src/modules/audit/activity.ts) | Enforced for Phase 02 & 03 mutations | [Phase 03 verification](phase-03.md#verification) |
| 10.06 | Log Admin ID/name, action, affected area, before/after, time, IP/session where appropriate, approval status and reason | 01–03 | [Design](role-permissions.md), [Shared audit writer](../apps/api/src/modules/audit/activity.ts) | Implemented with IP, session, redaction & before/after in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.07 | Ordinary Admin cannot edit/delete audit | 01–03 | [Design](role-permissions.md), [Shared audit writer](../apps/api/src/modules/audit/activity.ts) | Enforced by DB triggers & HTTP 403/405 in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.08 | Backend-enforced access | 01–03 | [Design](role-permissions.md), [Session guard](../apps/api/src/modules/access/staff-session.ts) | Enforced across auth, account, admin & super-admin APIs in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 10.09 | Super Admin visibility across site/settings, customers, orders/bookings, catalogue, payments/refunds, campaigns, coins, AI, analytics and logs | 07–12 | [Design](role-permissions.md), [Super Admin console](../apps/web/src/features/super-admin/super-admin-page.tsx) | Implemented in Phase 12 | [Phase 12 verification](phase-12.md#verification) |
| 10.10 | Filter/search by actor, date and module | 07–12 | [Design](role-permissions.md), [Super Admin API](../apps/api/src/modules/access/super-admin-router.ts) | Search/date/module/action filtering | [Phase 12 verification](phase-12.md#verification) |
| 10.11 | Inspect before/after | 07–12 | [Design](role-permissions.md), [Super Admin console](../apps/web/src/features/super-admin/super-admin-page.tsx) | JSON diff dialog implemented | [Phase 12 verification](phase-12.md#verification) |
| 10.12 | Export reports | 07–12 | [Design](role-permissions.md), [Super Admin API](../apps/api/src/modules/access/super-admin-router.ts) | CSV export with formula guard (audited) | [Phase 12 verification](phase-12.md#verification) |
| 10.13 | Identify suspicious activity | 07–12 | [Design](role-permissions.md), [Super Admin API](../apps/api/src/modules/access/super-admin-router.ts) | Deterministic rule evaluation | [Phase 12 verification](phase-12.md#verification) |
| 10.14 | Controlled eligible reversion | 07–12 | [Design](role-permissions.md), [Super Admin API](../apps/api/src/modules/access/super-admin-router.ts) | Eligible non-financial reversal; financial blocked | [Phase 12 verification](phase-12.md#verification) |
| 10.15 | Operational overrides | 07–12 | [Design](role-permissions.md), [Super Admin API](../apps/api/src/modules/access/super-admin-router.ts) | Session revocation, role matrix & restricted settings | [Phase 12 verification](phase-12.md#verification) |

## PRD §11

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 11.01 | Razorpay or approved gateway | 03–05 | [Design](integrations.md), [Razorpay adapter](../apps/api/src/modules/commerce/razorpay.ts) | Implemented; live/sandbox credentials pending (`D07`) | [Phase 05 verification](phase-05.md#verification) |
| 11.02 | UPI | 03–05 | [Design](integrations.md) | Gated until Razorpay keys configured | [Phase 05 verification](phase-05.md#verification) |
| 11.03 | Debit cards | 03–05 | [Design](integrations.md) | Gated until Razorpay keys configured | [Phase 05 verification](phase-05.md#verification) |
| 11.04 | Credit cards | 03–05 | [Design](integrations.md) | Gated until Razorpay keys configured | [Phase 05 verification](phase-05.md#verification) |
| 11.05 | Net banking | 03–05 | [Design](integrations.md) | Gated until Razorpay keys configured | [Phase 05 verification](phase-05.md#verification) |
| 11.06 | Wallets | 03–05 | [Design](integrations.md) | Gated until Razorpay keys configured | [Phase 05 verification](phase-05.md#verification) |
| 11.07 | COD if enabled | 03–05 | [Design](integrations.md), [Checkout](../apps/api/src/modules/commerce/cart-checkout-router.ts) | Implemented & tested end-to-end | [Phase 05 verification](phase-05.md#verification) |
| 11.08 | Secure checkout | 03–05 | [Design](integrations.md) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 11.09 | Backend verification | 03–05 | [Design](integrations.md) | HMAC + remote Razorpay lookup implemented | [Phase 05 verification](phase-05.md#verification) |
| 11.10 | Success/failure status | 03–05 | [Design](integrations.md) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 11.11 | Order creation | 03–05 | [Design](integrations.md) | Implemented with Serializable tx & idempotency | [Phase 05 verification](phase-05.md#verification) |
| 11.12 | Receipts | 03–05 | [Design](integrations.md) | Implemented (`/orders/:id/receipt`) | [Phase 05 verification](phase-05.md#verification) |
| 11.13 | Refunds | 03–05 | [Design](integrations.md), [Management API](../apps/api/src/modules/commerce/management-router.ts) | Implemented with idempotency & balance check | [Phase 05 verification](phase-05.md#verification) |
| 11.14 | Transaction history | 03–05 | [Design](integrations.md) | Implemented (`/admin/payments`) | [Phase 05 verification](phase-05.md#verification) |
| 11.15 | Reconciliation | 03–05 | [Design](integrations.md) | Implemented (`/admin/payments/reconciliation`) | [Phase 05 verification](phase-05.md#verification) |
| 11.16 | Webhooks | 03–05 | [Design](integrations.md), [Webhook router](../apps/api/src/modules/commerce/webhook-router.ts) | Implemented with raw-body HMAC & deduplication | [Phase 05 verification](phase-05.md#verification) |
| 11.17 | Failed-payment recovery | 03–05 | [Design](integrations.md) | Retry endpoint & status UI implemented | [Phase 05 verification](phase-05.md#verification) |
| 11.18 | No direct card storage | 03–05 | [Design](integrations.md) | Enforced — zero card fields in schema/API | [Phase 05 verification](phase-05.md#verification) |
| 11.19 | Verify webhook signature | 03–05 | [Design](integrations.md) | Verified via timing-safe HMAC-SHA256 | [Phase 05 verification](phase-05.md#verification) |
| 11.20 | Prevent duplicate orders | 03–05 | [Design](integrations.md) | Enforced via `(userId, idempotencyKey)` unique | [Phase 05 verification](phase-05.md#verification) |
| 11.21 | Payment logs | 03–05 | [Design](integrations.md) | `Payment`, `PaymentIntent` & `ProviderEvent` | [Phase 05 verification](phase-05.md#verification) |
| 11.22 | Never confirm or award from frontend success alone | 03–05 | [Design](integrations.md) | Enforced server-side | [Phase 05 verification](phase-05.md#verification) |

## PRD §12

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 12.01 | Referrals and invites | 06–10 | [Design](implementation-plan.md), [Referrals page](../apps/web/src/features/marketing/referrals-loyalty-page.tsx) | Implemented with DB no-self-referral CHECK | [Phase 10 verification](phase-10.md#verification) |
| 12.02 | Birthday rewards | 06–10 | [Design](implementation-plan.md), [Marketing API](../apps/api/src/modules/marketing/router.ts) | Implemented (1 claim/year) | [Phase 10 verification](phase-10.md#verification) |
| 12.03 | Anniversary rewards | 06–10 | [Design](implementation-plan.md), [Marketing API](../apps/api/src/modules/marketing/router.ts) | Implemented (1 claim/year) | [Phase 10 verification](phase-10.md#verification) |
| 12.04 | Loyalty levels | 06–10 | [Design](implementation-plan.md), [Marketing service](../apps/api/src/modules/marketing/service.ts) | Computed from verified PAID spend | [Phase 10 verification](phase-10.md#verification) |
| 12.05 | Support tickets | 06–08 | [Design](implementation-plan.md), [Support pages](../apps/web/src/features/community/support-pages.tsx) | Implemented in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 12.06 | Order complaints | 06–08 | [Design](implementation-plan.md), [Support API](../apps/api/src/modules/community/support-router.ts) | Implemented with order ownership check | [Phase 08 verification](phase-08.md#verification) |
| 12.07 | Booking enquiries | 06–08 | [Design](implementation-plan.md), [Support API](../apps/api/src/modules/community/support-router.ts) | Implemented with booking ownership check | [Phase 08 verification](phase-08.md#verification) |
| 12.08 | WhatsApp support | 02–08 | [Design](sitemap.md), [Contact page](../apps/web/src/features/community/support-pages.tsx) | Env-gated link; approved number pending | [Phase 08 verification](phase-08.md#verification) |
| 12.09 | Contact enquiries | 02–08 | [Design](sitemap.md), [Support API](../apps/api/src/modules/community/support-router.ts) | Implemented in Phase 08 (rate-limited) | [Phase 08 verification](phase-08.md#verification) |
| 12.10 | FAQ | 02–08 | [Design](sitemap.md), [FAQ page](../apps/web/src/features/community/support-pages.tsx) | Implemented in Phase 08 (published-only API) | [Phase 08 verification](phase-08.md#verification) |
| 12.11 | Recommendations | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Real category-based recommendations | [Phase 10 verification](phase-10.md#verification) |
| 12.12 | Recently viewed | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Powers recommendations & shop history | [Phase 10 verification](phase-10.md#verification) |
| 12.13 | Abandoned cart reminders | 07–10 | [Design](integrations.md), [Marketing admin](../apps/api/src/modules/marketing/management-router.ts) | Consent-filtered eligibility API; messaging provider pending (`D13`) | [Phase 10 verification](phase-10.md#verification) |
| 12.14 | Email and WhatsApp | 07–13 | [Design](integrations.md), [Notifications](../apps/api/src/modules/notifications/service.ts) | Queue/templates/consent ready; provider creds pending (`D13`) | [Phase 13 verification](phase-13.md#verification) |
| 12.15 | Order/booking notifications | 07–13 | [Design](integrations.md), [Templates](../apps/api/src/modules/notifications/templates.ts) | All 15 templates implemented & deduplicated | [Phase 13 verification](phase-13.md#verification) |
| 12.16 | Flash sales | 07–10 | [Design](integrations.md), [Offers page](../apps/web/src/features/marketing/offers-page.tsx) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 12.17 | Countdowns | 07–10 | [Design](integrations.md), [Offers page](../apps/web/src/features/marketing/offers-page.tsx) | Server-synced countdowns in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 12.18 | Trending | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Actual order-quantity based | [Phase 10 verification](phase-10.md#verification) |
| 12.19 | Best sellers | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Actual order-quantity based | [Phase 10 verification](phase-10.md#verification) |
| 12.20 | New arrivals | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 12.21 | Featured collections | 07–10 | [Design](integrations.md), [Highlights API](../apps/api/src/modules/marketing/router.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 12.22 | Promotional banners | 07–11 | [Design](integrations.md), [Banners API](../apps/api/src/modules/admin/router.ts) | Scheduled publishing in Phase 11 | [Phase 11 verification](phase-11.md#verification) |
| 12.23 | Seasonal campaigns | 07–10 | [Design](integrations.md), [Offers API](../apps/api/src/modules/marketing/router.ts) | Implemented in Phase 10 | [Phase 10 verification](phase-10.md#verification) |
| 12.24 | Newsletter | 07–13 | [Design](integrations.md), [Footer](../apps/web/src/app/footer.tsx) | Live subscribe/unsubscribe API wired | [Phase 13 verification](phase-13.md#verification) |
| 12.25 | Social media | 07–13 | [Design](integrations.md), [Gallery](../apps/web/src/features/photography/gallery.tsx) | Share links ready; official profiles pending B2World | [Phase 02 verification](phase-02.md#verification) |
| 12.26 | Sales analytics | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates + CSV export | [Phase 13 verification](phase-13.md#verification) |
| 12.27 | Customer acquisition | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates | [Phase 13 verification](phase-13.md#verification) |
| 12.28 | Product performance | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates | [Phase 13 verification](phase-13.md#verification) |
| 12.29 | Conversion | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real cart → order → paid rates | [Phase 13 verification](phase-13.md#verification) |
| 12.30 | Coupon performance | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates | [Phase 13 verification](phase-13.md#verification) |
| 12.31 | Coin liability | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real wallet liability computed | [Phase 13 verification](phase-13.md#verification) |
| 12.32 | Booking analytics | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates | [Phase 13 verification](phase-13.md#verification) |
| 12.33 | AI usage | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates | [Phase 13 verification](phase-13.md#verification) |
| 12.34 | Admin activity analytics | 07–13 | [Design](integrations.md), [Analytics API](../apps/api/src/modules/analytics/router.ts) | Real SQL aggregates (no PII) | [Phase 13 verification](phase-13.md#verification) |

## PRD §13

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 13.01 | Propose PRD stack: React, TypeScript, Tailwind, shadcn/ui, Node.js, PostgreSQL, Prisma, secure sessions, S3, approved payment and AI, email/WhatsApp, GA4 and internal analytics and approved hosting | 00 | [Design](architecture.md) | Documented | Review pending |
| 13.02 | Justify and obtain approval before changing architecture | 00 | [Design](architecture.md) | Documented | Review pending |

## PRD §14

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 14.01 | User | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Staff identity and session reference implemented. Account onboarding pending. | [Phase 02 verification](phase-02.md#verification) |
| 14.02 | Role | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.03 | Permission | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.04 | AdminActivityLog | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.05 | CustomerAddress | 01–03 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 03 with partial unique default constraint | [Phase 03 verification](phase-03.md#verification) |
| 14.06 | AuditLog | 01–03 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 03 with append-only DB trigger | [Phase 03 verification](phase-03.md#verification) |
| 14.07 | WebsiteSetting | 01 | [Design](database-design.md) | Proposed | Not run — Migration and permission tests |
| 14.08 | Product | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 14.09 | Category | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 14.10 | ProductVariant | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 14.11 | ProductImage | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 14.12 | Inventory | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 14.13 | PortfolioProject | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.14 | GalleryAlbum | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.15 | GalleryImage | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.16 | CustomerUpload | 02–04 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 04 (private storage + sharp validation) | [Phase 04 verification](phase-04.md#verification) |
| 14.17 | Cart | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.18 | Order | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.19 | OrderItem | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.20 | Payment | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.21 | Refund | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.22 | Coupon | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Model & quote evaluation implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.23 | Offer | 03–05 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Model & quote evaluation implemented in Phase 05 | [Phase 05 verification](phase-05.md#verification) |
| 14.24 | PhotographyService | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.25 | ServicePackage | 02 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 02 | [Phase 02 verification](phase-02.md#verification) |
| 14.26 | Booking | 04–06 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 14.27 | Availability | 04–06 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 06 | [Phase 06 verification](phase-06.md#verification) |
| 14.28 | AiGenerationRequest | 05–07 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 14.29 | GeneratedDesign | 05–07 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented in Phase 07 | [Phase 07 verification](phase-07.md#verification) |
| 14.30 | Review | 02–08 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `ProductReview` & `ServiceReview` with moderation & `staffResponse` | [Phase 08 verification](phase-08.md#verification) |
| 14.31 | Feedback | 06–08 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `Feedback` model & migration implemented | [Phase 08 verification](phase-08.md#verification) |
| 14.32 | CoinWallet | 06–09 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented with CHECK constraints | [Phase 09 verification](phase-09.md#verification) |
| 14.33 | CoinTransaction | 06–09 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented append-only ledger | [Phase 09 verification](phase-09.md#verification) |
| 14.34 | RewardActivity | 06–09 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `RewardConfig` + typed `CoinTxType` ledger | [Phase 09 verification](phase-09.md#verification) |
| 14.35 | VideoCampaign | 06–09 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `VideoCampaign` & `VideoWatchSession` | [Phase 09 verification](phase-09.md#verification) |
| 14.36 | GameSession | 06–09 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented with server challenge JSON | [Phase 09 verification](phase-09.md#verification) |
| 14.37 | ReferralRecord | 06–10 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented with no-self-referral CHECK | [Phase 10 verification](phase-10.md#verification) |
| 14.38 | SupportTicket | 06–08 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `SupportTicket`, `TicketMessage`, `ContactEnquiry` & `FaqItem` implemented | [Phase 08 verification](phase-08.md#verification) |
| 14.39 | Notification | 07–11 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | `NotificationRecord` persisted; outbound pending (`D13`) | [Phase 11 verification](phase-11.md#verification) |
| 14.40 | Relationships, indexes, constraints, validation and transaction handling | 01–07 | [Design](database-design.md), [Prisma schema](../apps/api/prisma/schema.prisma) | Implemented for Phase 02 tables. Remaining modules pending. | [Phase 02 verification](phase-02.md#verification) |

## PRD §15

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 15.01 | 360 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.02 | 390 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.03 | 430 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.04 | 768 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.05 | 1024 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.06 | 1366 px | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.07 | 1440 px and above | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.08 | Responsive navigation | 01–08 | [Design](ui-ux-guidelines.md), [Header](../apps/web/src/app/header.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.09 | Mobile-friendly admin | 01–08 | [Design](ui-ux-guidelines.md) | Proposed | Not run — Responsive and accessibility matrix |
| 15.10 | Responsive tables and charts | 01–08 | [Design](ui-ux-guidelines.md) | Proposed | Not run — Responsive and accessibility matrix |
| 15.11 | Touch-friendly controls | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.12 | Optimised loading | 01–08 | [Design](ui-ux-guidelines.md), [Responsive images](../apps/web/src/features/home/editorial-image.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.13 | Lazy loading | 01–08 | [Design](ui-ux-guidelines.md), [Responsive images](../apps/web/src/features/home/editorial-image.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.14 | Image compression | 01–08 | [Design](ui-ux-guidelines.md), [Responsive images](../apps/web/src/features/home/editorial-image.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.15 | Fast page loading | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Local build and responsive image optimisation complete. Live performance verification pending. | [Phase 01 build and media report](phase-01.md#verification) |
| 15.16 | No horizontal overflow/clipping | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.17 | Form validation | 01–08 | [Design](ui-ux-guidelines.md), [Newsletter form](../apps/web/src/app/footer.tsx) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.18 | Accessible contrast | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Implemented for Phase 01 preview | [Phase 01 browser checks](phase-01.md#verification) |
| 15.19 | SEO-friendly structure | 01–08 | [Design](ui-ux-guidelines.md), [Styles](../apps/web/src/styles/index.css) | Semantic structure and metadata in preview. Production rendering pending. | Phase 01 semantic review |

## PRD §16

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 16.01 | Secure authentication | 01–03 | [Design](architecture.md), [Auth router](../apps/api/src/modules/auth/router.ts) | Implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 16.02 | RBAC | 01–03 | [Design](architecture.md), [Session guard](../apps/api/src/modules/access/staff-session.ts) | Implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 16.03 | Backend Admin/Super Admin checks | 01–03 | [Design](architecture.md), [Governance router](../apps/api/src/modules/access/governance-router.ts) | Implemented in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 16.04 | Password hashing | 01–03 | [Design](architecture.md), [Security helpers](../apps/api/src/modules/auth/security.ts) | Implemented with scrypt + random salt in Phase 03 | [Phase 03 verification](phase-03.md#verification) |
| 16.05 | Session management | 01–03 | [Design](architecture.md), [Session guard](../apps/api/src/modules/access/staff-session.ts) | Implemented with opaque cookies, expiry, idle timeout & revocation | [Phase 03 verification](phase-03.md#verification) |
| 16.06 | Input validation | 01–03 | [Design](architecture.md) | Zod strict validation across Phase 02 & 03 endpoints | [Phase 03 verification](phase-03.md#verification) |
| 16.07 | Rate limits | 01–03 | [Design](architecture.md), [Rate limiter](../apps/api/src/modules/auth/rate-limit.ts) | Implemented in-memory for single-instance; Redis recommended for multi-node | [Phase 03 verification](phase-03.md#verification) |
| 16.08 | Secure API endpoints | 01–03 | [Design](architecture.md) | CSRF, Origin, no-store, Helmet CSP & redaction applied | [Phase 03 verification](phase-03.md#verification) |
| 16.09 | Audit logging | 01–03 | [Design](architecture.md), [Audit writer](../apps/api/src/modules/audit/activity.ts) | Append-only `AdminActivityLog` & `AuditLog` active | [Phase 03 verification](phase-03.md#verification) |
| 16.10 | Common web vulnerability protections | 01–03 | [Design](architecture.md) | CSRF, IDOR ownership, anti-enumeration, timing-safe checks & CSP | [Phase 03 verification](phase-03.md#verification) |
| 16.11 | File upload validation | 02–05 | [Design](architecture.md) | Proposed | Not run — Private access and verification tests |
| 16.12 | Server payment verification | 02–05 | [Design](architecture.md) | Proposed | Not run — Private access and verification tests |
| 16.13 | Protected galleries | 02–05 | [Design](architecture.md) | Proposed | Not run — Private access and verification tests |
| 16.14 | Secure AI API keys | 02–05 | [Design](architecture.md) | Proposed | Not run — Private access and verification tests |

## PRD §17

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 17.01 | Complete architecture proposal | 00 | [Design](architecture.md) | Documented | Review pending |
| 17.02 | Database schema and migrations | 01 | [Design](implementation-plan.md) | Proposed | Not run — Migration review |
| 17.03 | Responsive customer site | 02–07 | [Design](implementation-plan.md) | Proposed | Not run — Portal UAT |
| 17.04 | Admin dashboard | 02–07 | [Design](implementation-plan.md) | Proposed | Not run — Portal UAT |
| 17.05 | Super Admin dashboard | 02–07 | [Design](implementation-plan.md) | Proposed | Not run — Portal UAT |
| 17.06 | AI Product Generator | 05 | [Design](implementation-plan.md) | Proposed | Not run — AI UAT |
| 17.07 | E-commerce | 03 | [Design](implementation-plan.md) | Proposed | Not run — Commerce UAT |
| 17.08 | Promotional and coupon system | 03 | [Design](implementation-plan.md) | Proposed | Not run — Commerce UAT |
| 17.09 | Payment integration | 03 | [Design](implementation-plan.md) | Proposed | Not run — Commerce UAT |
| 17.10 | Photography booking | 04 | [Design](implementation-plan.md) | Proposed | Not run — Booking/gallery UAT |
| 17.11 | Gallery and portfolio | 04 | [Design](implementation-plan.md) | Proposed | Not run — Booking/gallery UAT |
| 17.12 | Feedback and reviews | 06 | [Design](implementation-plan.md) | Proposed | Not run — Rewards UAT |
| 17.13 | Coin wallet | 06 | [Design](implementation-plan.md) | Proposed | Not run — Rewards UAT |
| 17.14 | Watch & Earn | 06 | [Design](implementation-plan.md) | Proposed | Not run — Rewards UAT |
| 17.15 | Play & Earn games | 06 | [Design](implementation-plan.md) | Proposed | Not run — Rewards UAT |
| 17.16 | Email/WhatsApp integration | 07 | [Design](implementation-plan.md) | Proposed | Not run — Provider sandbox |
| 17.17 | API documentation | 08 | [Design](implementation-plan.md) | Proposed | Not run — Release and documentation review |
| 17.18 | Testing documentation | 08 | [Design](implementation-plan.md) | Proposed | Not run — Release and documentation review |
| 17.19 | Deployment setup | 08 | [Design](implementation-plan.md) | Proposed | Not run — Release and documentation review |
| 17.20 | Source and project documentation | 08 | [Design](implementation-plan.md) | Proposed | Not run — Release and documentation review |

## PRD §18

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 18.01 | Register and log in | 01–03 | [Design](implementation-plan.md), [Auth pages](../apps/web/src/features/auth/auth-pages.tsx) | Implemented in Phase 03 (email verification delivery pending provider) | [Phase 03 verification](phase-03.md#verification) |
| 18.02 | Browse and search products | 02–04 | [Design](implementation-plan.md), [Shop page](../apps/web/src/features/shop/shop-page.tsx) | Implemented in Phase 04 | [Phase 04 verification](phase-04.md#verification) |
| 18.03 | Upload and generate a personalised design | 05–07 | [Design](implementation-plan.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Local editing active; live AI key pending (`D10`) | [Phase 07 verification](phase-07.md#verification) |
| 18.04 | Preview and purchase a custom product | 05–07 | [Design](implementation-plan.md), [Studio page](../apps/web/src/features/studio/studio-page.tsx) | Verified end-to-end with order snapshot | [Phase 07 verification](phase-07.md#verification) |
| 18.05 | Add to cart and complete checkout | 03–05 | [Design](implementation-plan.md), [Checkout](../apps/web/src/features/commerce/checkout-page.tsx) | Implemented in Phase 05 (COD verified; Razorpay keys pending) | [Phase 05 verification](phase-05.md#verification) |
| 18.06 | Verify payment securely | 03–05 | [Design](implementation-plan.md), [Webhook router](../apps/api/src/modules/commerce/webhook-router.ts) | HMAC & server verification implemented; live sandbox pending | [Phase 05 verification](phase-05.md#verification) |
| 18.07 | Book photography | 04–06 | [Design](implementation-plan.md), [Booking flow](../apps/web/src/features/photography/booking-page.tsx) | Implemented in Phase 06 (concurrent race verified) | [Phase 06 verification](phase-06.md#verification) |
| 18.08 | Access authorised galleries | 04–08 | [Design](implementation-plan.md), [My Gallery](../apps/web/src/features/community/my-gallery-pages.tsx) | Implemented & isolation-verified in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 18.09 | Submit feedback and reviews | 06–08 | [Design](implementation-plan.md), [Feedback page](../apps/web/src/features/community/feedback-page.tsx) | Implemented & moderation-verified in Phase 08 | [Phase 08 verification](phase-08.md#verification) |
| 18.10 | Credit/redeem coins correctly | 06–09 | [Design](implementation-plan.md), [Rewards ledger](../apps/api/src/modules/rewards/ledger.ts) | Verified end-to-end incl. race & reversal | [Phase 09 verification](phase-09.md#verification) |
| 18.11 | Video and game limits | 06–09 | [Design](implementation-plan.md), [Rewards router](../apps/api/src/modules/rewards/router.ts) | Daily caps & anti-cheat verified in Phase 09 | [Phase 09 verification](phase-09.md#verification) |
| 18.12 | Admin can manage content and operations | 01–11 | [Design](role-permissions.md), [Admin dashboard](../apps/web/src/features/admin/admin-shell.tsx) | All 23 modules & publishing verified | [Phase 11 verification](phase-11.md#verification) |
| 18.13 | Super Admin sees relevant system information | 01–12 | [Design](role-permissions.md), [Super Admin console](../apps/web/src/features/super-admin/super-admin-page.tsx) | Verified across RBAC, audit & config | [Phase 12 verification](phase-12.md#verification) |
| 18.14 | Super Admin inspects before/after Admin changes | 01–07 | [Design](role-permissions.md) | Proposed | Not run — Role and audit acceptance |
| 18.15 | Ordinary Admin cannot alter logs | 02–07 | [Design](role-permissions.md), [Shared audit writer](../apps/api/src/modules/audit/activity.ts) | Updates/deletes denied by PostgreSQL for Phase 02 audit. Staff audit UI and wider rollout pending. | [Phase 02 verification](phase-02.md#verification) |
| 18.16 | All pages work on mobile/tablet/desktop | 08 | [Design](ui-ux-guidelines.md) | Proposed | Not run — Release browser matrix |
| 18.17 | No major broken links, UI defects or nonfunctional controls | 08 | [Design](ui-ux-guidelines.md) | Proposed | Not run — Release browser matrix |

## PRD §19

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 19.01 | Clean reusable code and folder structure | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.02 | Git and meaningful commits | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.03 | Separate frontend/backend responsibilities | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.04 | Secrets in environment | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.05 | No hardcoded business data | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.06 | Reusable components | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.07 | Maintain migrations | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.08 | API documentation | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.09 | Critical workflow testing | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.10 | Keep working development version | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.11 | Regular updates | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.12 | Early blocker reporting | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.13 | Production deployment only with approval | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.14 | No dummy completion claims | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |
| 19.15 | Identify integration credentials and limitations | 01–08 | [Design](implementation-plan.md) | Proposed | Not run — Phase closeout and deployment record |

## PRD §20

| ID | Requirement or acceptance criterion | Phase | Design location | Implementation | Verification / evidence |
| --- | --- | --- | --- | --- | --- |
| 20.01 | Technical architecture | 00 | [Design](README.md) | Documented | Review pending |
| 20.02 | Database design | 00 | [Design](README.md) | Documented | Review pending |
| 20.03 | Sitemap | 00 | [Design](README.md) | Documented | Review pending |
| 20.04 | UI/UX wireframes | 00 | [Design](README.md) | Documented | Review pending |
| 20.05 | Admin/Super Admin permissions | 00 | [Design](README.md) | Documented | Review pending |
| 20.06 | Development approach | 00 | [Design](README.md) | Documented | Review pending |
| 20.07 | API and integration requirements | 00 | [Design](README.md) | Documented | Review pending |
| 20.08 | Feature-wise implementation plan | 00 | [Design](README.md) | Documented | Review pending |

## Client revision R1

| Source | Status and implementation | Verification |
| --- | --- | --- |
| R1 / §§3, 6 homepage | Implemented in home/storefront.tsx, home-page.tsx, app/header.tsx, styles/store.css and catalogue/public-router.ts. Replaces static Shop section. | verify-phase01.mjs passed all widths, including search, carousel, filters, product navigation, images and homepage axe checks. |
| R1 / photography | npm start includes database check. Restored sample data access, compact photography.css. | 12 service images rendered at all widths. |
| R1 / preview | railway.json, scripts/check-preview.mjs, server.ts | Local readiness and write rejection verified. No remote deployment. |
| R1 / §10 and commerce | Equal staff permissions, customer login revisions, staff publishing, COD fee and external alerts deferred | See storefront revision for conflicts and pending acceptance. |

## R2 storefront acceptance

| Source | Status and code | Verification |
| --- | --- | --- |
| Client R2 §§1–5, 10–12 and PRD homepage | Implemented in app/header.tsx, app/footer.tsx, features/home/{banner,home-page,storefront}.tsx and styles/store.css. Shopping navigation, three slides, ten image categories and compact secondary features. | verify-phase01.mjs, desktop and mobile screenshots |
| R2 §§6–8 and PRD catalogue | Implemented in prisma/seed-catalogue.ts and modules/catalogue/public-router.ts. Ten groups with five unique fixtures each, 50 price and image records. | All 50 detail IDs, prices, SKU uniqueness, image decode, guest cart and three hero changes checked by verify-phase01.mjs |
| R2 §8 and PRD administrative operations | Product name and publication updates in admin-modules.tsx use versioned audited API. Inventory pagination in management-router.ts. | verify-phase04.mjs isolated PostgreSQL checks for publication visibility, staff edit, customer denial and inventory |
| R2 §9 | Quote form in features/home/bulk.tsx, validated and stored by modules/community/support-router.ts. | Browser form and isolated valid/invalid API requests passed. No external notification |
| R2 §§13–15 | Responsive images, card controls, layout, type checking, linting, build and local Railway simulation | See storefront-50.md. Remote Railway verification pending |


---

## 28 Customer Website Pages — Full-Stack Compliance Matrix (PRD §3)

*Updated after full-stack audit & implementation of COD surcharge (₹10–15), Admin order notifications, live CMS hero banners, CMS-backed policies, and Admin product creation.*

| # | Page | Route | Frontend | Backend API | PostgreSQL DB | RBAC | Functional & Responsive | Status | Remaining Dependencies / Blockers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Home | `/` | Live | `/storefront`, `/banners`, `/offers`, `/testimonials` | Yes | Public | Live 50 products, 3 hero slides, bulk quote, 8 widths | **Implemented and verified** | Final B2World copy/imagery (`D04`, `D05`) |
| 02 | About Us | `/about` | Live | `/content/about` | Yes | Public | Editorial story, studio setup, team layout | **Implemented and verified** | Real premises photo & team profiles (`D04`); push `portrait-studio-*` |
| 03 | Photography Services | `/photography` | Live | `/services` | Yes | Public | 12 PRD categories, responsive WebP | **Implemented and verified** | Approved B2World packages (`D08`) |
| 04 | Service Details | `/photography/:serviceSlug` | Live | `/services/:slug`, `/bookings/availability` | Yes | Public browse / Auth book | Packages, add-ons, reviews, booking entry | **Implemented and verified** | Final pricing & studio hours (`D08`) |
| 05 | Portfolio | `/portfolio`, `/portfolio/:projectSlug` | Live | `/portfolio[/:slug]` | Yes | Public | Category filter, project detail, album preview | **Implemented and verified** | Cleared client shoots (`D08`) |
| 06 | Gallery | `/gallery`, `/gallery/:albumSlug` | Live | `/galleries`, `/gallery-images/:id` | Yes | Public / owner-gated private | Grid & masonry, lightbox, keyboard nav, share | **Implemented and verified** | Client consent & approved video assets |
| 07 | Shop | `/shop`, `/shop/category/:categorySlug` | Live | `/products`, `/categories` | Yes | Public | Search, category/price/variant filters, sort, pagination | **Implemented and verified** | Production SKUs (`D05`) |
| 08 | Product Details | `/shop/products/:productSlug` | Live | `/products/:slug`, `/me/wishlist` | Yes | Public / Auth actions | Gallery, zoom, variants, stock, reviews, cart/buy/customise | **Implemented and verified** | Final manufacturing imagery (`D05`) |
| 09 | AI Product Studio | `/studio` | Live | `/studio/*` | Yes | Auth for upload/gen/save | Local `sharp` edits, quotas, print check, cart link | **Awaiting credentials or approval** | `OPENAI_API_KEY` (`D10`); live gen honestly gated `503` |
| 10 | Customisation | `/shop/products/:productSlug/customise` | Live | `/uploads`, `/customisations` | Yes | Auth for private upload/save | Photo upload, text, crop/resize, print validation | **Implemented and verified** | S3/R2 storage before multi-replica scaling |
| 11 | Offers | `/offers` | Live | `/offers` | Yes | Public | Active offers, coupons, countdowns, server validation | **Implemented and verified** | Approved campaigns (`D11`) |
| 12 | Rewards | `/rewards` | Live | `/rewards/config`, `/rewards/activities` | Yes | Public discover / Auth claim | Earning rules, exchange rate, links to earn/games | **Implemented and verified** | Final coin economics (`D11`) |
| 13 | Games | `/rewards/games` | Live | `/rewards/games/*` | Yes | Auth | 5 server-authoritative games, daily caps, ledger credit | **Implemented and verified** | Final reward caps (`D12`) |
| 14 | Watch & Earn | `/rewards/watch` | Live | `/rewards/videos/*` | Yes | Auth | Progress tracking, verified completion, duplicate guard | **Implemented and verified** | Licensed video files (`D12`) |
| 15 | Cart | `/cart` | Live | `/cart`, `/cart/items`, `/cart/merge` | Yes | Guest local / Auth DB | Persist, merge, qty/stock check, customisation info | **Implemented and verified** | None |
| 16 | Checkout | `/checkout` | Live | `/checkout/options`, `/cart/quote`, `/checkout` | Yes | Auth | Addresses, delivery, coupon, coins, **₹10–15 COD surcharge**, **Admin order notification** | **Implemented and verified** *(COD)* | Razorpay keys (`D07`), email/WhatsApp dispatch (`D13`), pincode zone mapping (`D06`) |
| 17 | Payment Status | `/payment/:reference` | Live | `/payment-intents/:ref`, `/webhooks/razorpay` | Yes | Owner | Success/pending/failed, COD distinct from paid, HMAC webhook | **Awaiting credentials or approval** | Live Razorpay reconciliation (`D07`) |
| 18 | My Orders | `/account/orders`, `/account/orders/:id` | Live | `/me/orders[/:id]` | Yes | Owner | History, tracking, customisation snapshot, cancel/refund | **Implemented and verified** | Courier tracking integration |
| 19 | My Bookings | `/account/bookings`, `/account/bookings/:id` | Live | `/bookings/*` | Yes | Owner | Upcoming/past, holds, anti-double-booking, cancel/reschedule | **Implemented and verified** | Live advance payment (`D07`), studio schedule (`D08`) |
| 20 | My Gallery | `/account/gallery`, `/account/gallery/:albumId`, `/gallery/share/:token` | Live | `/me/galleries/*`, `/gallery-shares/redeem` | Yes | Owner / scoped grant | Private albums, uploads, saved AI designs, favourites, shares | **Implemented and verified** | S3/R2 signed storage |
| 21 | My Coins | `/account/coins` | Live | `/me/coins`, `/me/coin-transactions` | Yes | Owner | Ledger, earned/redeemed/expired, non-negative DB check | **Implemented and verified** | Approved exchange rate (`D11`) |
| 22 | Wishlist | `/account/wishlist` | Live | `/me/wishlist[/:productId]` | Yes | Auth | Save/remove, stock sync, product links | **Implemented and verified** | None |
| 23 | Feedback & Reviews | `/feedback` | Live | `/reviews`, `/feedback`, `/uploads` | Yes | Auth submit / Admin moderate | Star ratings, attachments, suggestions, complaints, public approved only | **Implemented and verified** | Staff moderation SLA |
| 24 | Contact Us | `/contact` | Live | `/contact-enquiries`, `/site-settings` | Yes | Public (rate-limited) | General/photo/order/bulk enquiries, live studio settings, WhatsApp link | **Implemented and verified** | Official WhatsApp, email, hours (`D13`) |
| 25 | FAQ | `/faq` | Live | `/faqs` | Yes | Public / Admin manage | Categorised accessible accordions | **Implemented and verified** | Approved FAQ copy |
| 26 | Policies | `/policies/{privacy,terms,shipping,refunds}` | Live | `/site-content` (`policy-*`) | Yes | Public / Admin CMS manage | **CMS-backed** live rendering + honest draft fallback | **Implemented and verified** *(draft outline)* | Legal counsel approval (`D06`, `D09`) |
| 27 | Login & Register | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Live | `/auth/*` | Yes | Public / rate-limited | Scrypt, HttpOnly cookies, CSRF, recovery, separate Admin/Super Admin logins | **Implemented and verified** | Outbound email provider (`D13`) |
| 28 | My Account | `/account`, `/account/profile`, `/account/addresses`, `/account/settings` | Live | `/me`, `/me/addresses`, `/me/password` | Yes | Owner | Profile, addresses, password, comm preferences, account nav | **Implemented and verified** | None |

### Role-Based Access Control Governance Note (Client Meeting Conflict)
- **Client meeting request:** Equal business-operation permissions for **Admin** and **Super Admin** (create/edit/publish/deactivate products, variants, prices, inventory, orders, bookings, offers, reviews, CMS, operational settings). **Both roles currently share all 20 business-operation permissions in `ADMIN_PERMISSIONS`.**
- **Original PRD §10 safeguard retained (pending B2World sign-off):** `SUPER_ADMIN_ONLY_PERMISSIONS` (`settings.restricted`, `access.admin.manage`, `access.roles.manage`, `audit.activity.read`, `audit.security.read`) and append-only `AdminActivityLog` immutability (PostgreSQL triggers + HTTP `405`) remain restricted and enforced until B2World formally confirms governance changes.

## PRD section 3 customer account entry

The customer request supersedes the separate account gate and header. The signed-out account now uses the login form. Login and registration use the existing studio photograph and shared storefront navigation, including recovery and account routes. Staff login is unchanged. See app/header.tsx, features/auth/auth-pages.tsx, features/account/account-pages.tsx and styles/account.css in apps/web/src.

scripts/verify-customer-entry.mjs passed for login, register, signed-out account, forgot-password, reset-password and verify-email at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px. The first three passed password toggle and required input checks plus axe WCAG A/AA checks at 390, 768 and 1440. Isolated mobile registration and login and Phase 03 backend checks passed. Live email delivery remains outside this UI change.

## PRD section 3 development role shortcuts

Run npm run demo:enable on the migrated local memento_phase02 database, then npm run dev. On /login or signed-out /account the Customer, Admin and Super Admin buttons call the normal portal endpoints. These are real local privileges. Use only with disposable data and never share or tunnel the development server. The generated shared password is kept in the ignored apps/web/.env.development.local file. Enabling again rotates it. Run npm run demo:disable to remove the setting, deactivate the accounts and revoke sessions while preserving audit history. Do not migrate these accounts to staging or production.

Implementation in apps/api/prisma/demo-accounts.ts, apps/web/vite.config.ts and features/auth/auth-pages.tsx. Verified with node scripts/verify-demo-login.mjs on Vite port 5173 for all roles and eight widths on both pages. Production JS checked for absence of the password and credential disclosure UI.

## Personalised frames extension

The five supplied frame designs extend the original 50 fixtures to 55, with 10 in photo-frames. See apps/api/prisma/seed-catalogue.ts and apps/web/public/images/catalog-*frame-*.webp. The preview uses the existing frame customiser. Dimensions, prices, materials and inventory are illustrative. Confirm image permissions and specifications before commercial publication. Verified the homepage, category and five detail pages at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px including image decoding and customisation links. Type checking, lint and web build passed.

## Trending product videos

The homepage storefront features the two supplied portrait clips for the existing Red Thread Black Frame fixture when published and marked trending. Both use local poster images, native controls and user-initiated playback. No duplicate SKUs. Confirm publication rights before public release. Verified playback, pause handoff, detail link and overflow at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px with scripts/verify-trending-videos.mjs.

## PRD section 3 and 5 interactive product revision

See [Live product preview and artwork](live-preview.md). The latest brief adds a 3.5-second hero, custom pixel dimensions, tone and sharpening controls, local AI enlargement, interactive 3D previews and PNG export. Product details and the customiser share the viewer. Print approval and production matching require separate checks.

## PRD §§3 and 5 · save and purchase personalised products

- Implemented in `shop/customise-page.tsx` and `catalogue/customer-router.ts`. A saved version with a failed print check or no artwork is displayed as a draft. Existing versions stay intact when editing. GET and POST /customisations return variant and private upload metadata.
- Implemented in `commerce/cart-checkout-router.ts`. Both POST /cart/items and POST /checkout reject ineligible saved designs with HTTP 422. Existing warning-level checks remain orderable. Order items preserve crop settings alongside upload ID and text.
- Regression coverage in `scripts/verify-phase04.mjs` includes draft recovery, low resolution rejection, private upload ownership and a local personalised COD order. `scripts/verify-phase05.mjs` covers bag, checkout, order history and receipts.
- Local verification passed for type checking, lint, API and web builds, and both suites. Overflow and axe checks passed for the Portrait Frame customiser, bag, checkout, payment status, order list and receipt at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px. Red Thread Black Frame passed draft and private photo restoration after reload, Buy now at 390 px and Add design to bag at 1440 px. A 360 px receipt overflow was fixed and retested. Live payment and hosted deployment remain unverified.

## Storefront simplification · PRD sections 2–3

The mentor requested a simpler shopping experience. The new retail stylesheet and shared header give the customer routes one search, menu, wordmark and cart pattern. The category drawer keeps services and account links accessible on smaller screens. The homepage places the full first collection before the two videos. The shop groups categories and search within filters and keeps sorting beside collection shortcuts. Shared type, spacing and form styling also apply to staff views. Catalogue records, APIs, permissions and database schema are unchanged.

Verification uses scripts/verify-phase01.mjs for the homepage and shopping interactions and scripts/verify-store-preview.mjs for 35 customer routes, all 55 unique product links and carousel behaviour. Both passed at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px. Guest checks cover the signed-out state of protected routes. The newsletter response is mocked in the interaction test.
Admin and Super Admin responsive and axe checks passed across the same eight widths on six routes each (verify-phase11.mjs and verify-phase12.mjs, isolated test schemas). Final catalogue toolbar and compact price styling were rechecked at all eight widths including open mobile filters. TypeScript, lint and the web production build passed. Vite reported large chunks.

## Customer storefront campaign revision · PRD sections 2–3

The reference informed the compact retail layout and product actions. The latest client revision restores the original single-line Playfair Display wordmark across the header and footer. The camera badge, outlined display type and red poster conflicted with the brand brief. The split hero now uses ivory, charcoal and three original generated product scenes. The charcoal and gold bulk gifting link leads to the existing wedding enquiry section. Product listings and videos are unchanged. Prices and reductions use catalogue data. The customer-facing design introduces no review totals, store locations or promotional claims from the reference.

Implementation is in app/header.tsx, app/footer.tsx, features/home/banner.tsx, features/home/storefront.tsx, features/shop/components.tsx and styles/campaign.css under apps/web/src. The product size link opens product options. Customisation, eligible direct cart additions and wishlist use their existing paths. No server, database or provider change.

The Chrome preview check covered 35 public and signed-out routes at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px using scripts/verify-store-preview.mjs. The local catalogue returned all 55 distinct detail links. Set MEMENTO_SOFTWARE_RENDERING=1 for the browser checks if GPU screenshot capture stalls. See the branding revision below for subsequent checks.
Phase 01 homepage interactions, all three slides, category selection and reset, guest cart count, quote dialog, search and axe passed at all eight widths. The final category image borders and shop layout were rechecked at the same widths. TypeScript, lint and production web build passed with a large bundle warning. No live checkout or deployment performed.

### Branding revision — customer home and shared navigation

PRD customer Home and imagery requirements, updated by client screenshots. Restored the shared Wordmark in app/header.tsx, reused by the footer. Updated features/home/banner.tsx and storefront.tsx plus styles/campaign.css. New generated frame, album and mug artwork is served from public/images/keepsake* at 480, 900 and 1500 px. Existing CMS copy, catalogue, quote destination, permissions and API contracts remain unchanged.

Type checking, lint and production web build passed with a bundle size warning. Phase 01 passed at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px including the carousel, image decoding, quote dialog and axe (artifacts/phase-01/results.json). Store preview verified autoplay, pause, swipe and 55 distinct product links. Across runs all 35 public and guest pages fit at those widths after layout settled. An immediate desktop-to-360 resize intermittently measured 33 px overflow on the wedding gallery and print shop. A separate rerun timed out on portfolio. The targeted check with 250 ms settling time passed (artifacts/stable.log). Transient resizing remains unconfirmed. No production deployment.

### Home category image interaction

Customer Home follow-up in apps/web/src/styles/campaign.css. Frames, Albums and Canvas share the same starting perspective and scale to 104% over 250 ms on hover or keyboard focus. The album keeps its spine and page borders. An isolated Chrome check verified matching initial, hover and return transforms at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px.

### Customer catalogue presentation — PRD §§3 and 15

Implemented in features/home/storefront.tsx, features/shop/components.tsx and styles/campaign.css under apps/web/src. Tall crops clipped products and the narrow four-column grid left large desktop margins. Shared square thumbnails and compact actions now use the catalogue photography. The natural red thread thumbnail excludes a chat overlay. Original files and product data are unchanged. Category covers replace portraits. The catalogue follows the shortcuts, with New arrivals linked in its heading and bulk gifting between collections.

Local Chrome layout checks (artifacts/grid-layout.log) covered home, shop, shop?collection=prints, the heirloom album detail page and signed-out wishlist at 360, 390, 430, 768, 1024, 1366, 1440, 1600 and 1920 px. No document overflow. Home columns in order were 2/2/2/3/4/5/5/5/5 and shop columns were 2/2/2/3/3/4/4/5/5. All 55 preview detail links resolved. Phase 01 interactions and axe passed at the eight required widths before final thumbnail and grid refinements. Type checking, lint and production web build passed with a bundle size warning. Preview imagery includes mockups. Business photography approval remains pending.


### Customer storefront • portrait catalogue revision

PRD §§3, 15, 20 and client responsive brief. Implemented locally in web app navigation, home, shop and campaign styles. [Review, file map, eight-width matrix and API evidence](storefront-review.md) · [Asset inventory](portrait-inventory.csv). 55 distinct preview products. Two original photos await native portrait reshoots. Business media approval, physical-device sign-off and deployment pending.

### Upper homepage refinement

PRD §§3, 15, 20 • hero, category photography, navigation and bulk gifting transition implemented in home/banner, home/storefront and campaign.css. [Eight-width evidence and image manifest](storefront-review.md#upper-homepage-refinement). Ten category routes and 55 products verified locally. Physical devices and publication approval pending.
