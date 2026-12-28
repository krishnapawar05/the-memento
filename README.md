<div align="center">

# THE MEMENTO

**AI-Powered Photography, Personalised Photo Products & Single-Vendor E-Commerce Platform**  
Built for **B2World** *(a unit of BTOW Pvt. Ltd.)*

![THE MEMENTO Hero](apps/web/public/images/hero-1200.webp)

*Warm Ivory `#F4EFE8` · Charcoal `#171717` · Muted Gold `#B69A78` · White `#FFFFFF` · Soft Beige `#E8DED2`*

</div>

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Visual Showcase](#2-visual-showcase)
3. [Design System & UX Standards](#3-design-system--ux-standards)
4. [Technology Stack & Architecture](#4-technology-stack--architecture)
5. [Repository Structure](#5-repository-structure)
6. [Application Routes (Sitemap)](#6-application-routes-sitemap)
7. [Core End-to-End Workflows](#7-core-end-to-end-workflows)
8. [Database Design (PostgreSQL + Prisma)](#8-database-design-postgresql--prisma)
9. [REST API & Security Architecture](#9-rest-api--security-architecture)
10. [Local Development Setup](#10-local-development-setup)
11. [Environment Variables](#11-environment-variables)
12. [Testing & Verification](#12-testing--verification)
13. [Render Deployment Guide](#13-render-deployment-guide)
14. [PRD Status, Integrations & Pending Approvals](#14-prd-status-integrations--pending-approvals)
15. [Documentation Index](#15-documentation-index)

---

## 1. Project Overview

**THE MEMENTO** is a full-stack, single-vendor luxury photography and personalised gifting platform specified by `THE MEMENTO – AI-Powered Photography, Personalised Products & E-Commerce Platform.pdf`.

It unifies:
- **Editorial Storefront & Product Catalogue** — 50-product R2 development preview across 10 collections, search, filtering, sorting, comparison, wishlist, recently viewed, and product customisation.
- **Photography Services, Portfolio & Public Gallery** — all 12 PRD photography categories (Wedding, Pre-wedding, Engagement, Birthday, Maternity, Baby, Family, Couple, Portrait, Fashion, Corporate, Custom), packages, add-ons, portfolio projects, accessible lightbox gallery, and About Us.
- **Photography Booking System** — step-by-step booking flow, availability & blocked dates, transactional double-booking prevention, holds, advance/full payments, offline bookings, rescheduling, and cancellations.
- **AI Product Studio** — creative workspace supporting 12 product types, photo upload, prompt/style/template generation (gated until `OPENAI_API_KEY` is configured), real server-side `sharp` cropping/resizing/enhancement, print-quality validation, generation history, and cart integration.
- **Cart, Checkout, Orders & Payments** — server-authoritative pricing, guest-to-user cart merge, coupons, coin redemption, inventory reservations, COD toggle, Razorpay adapter with raw-body HMAC-SHA256 webhook verification, independent order/payment statuses, and refunds.
- **Private Customer Gallery, Reviews, Support & Policies** — owner-scoped albums, download permissions, expiring/revocable share links, review moderation, FAQs, contact enquiries, support tickets, and draft policy pages.
- **Rewards, Watch & Earn, Play & Earn & Marketing** — transaction-based coin ledger with DB `CHECK` constraints, video completion rewards, 5 server-authoritative games (Spin the Wheel, Scratch Card, Daily Check-in, Memory Matching, Quiz Challenge), offers/coupons/stacking rules, referrals, and loyalty milestones.
- **Admin Dashboard (23 Modules)** — responsive sidebar/drawer, 16 real DB-backed KPIs, accessible charts, full CRUD/archival, CMS publishing, website settings, notifications, and reports.
- **Super Admin Governance & Audit Log** — isolated `/super-admin` portal, Admin account management, RBAC matrix, append-only `AdminActivityLog` (HTTP `405` lock + PostgreSQL triggers), suspicious activity detection, formula-safe CSV export, and controlled reversal of eligible non-financial actions.
- **Notifications, Analytics & Cross-Module Integration** — 15 reusable notification templates with consent enforcement, live Footer newsletter subscription, 9-module zero-PII internal analytics, privacy-safe GA4 wrapper, and live CMS-driven announcement/contact settings.

---

## 2. Visual Showcase

Representative rights-cleared local preview assets bundled in `apps/web/public/images/`:

| Photography Services | Personalised Photo Frames | Wedding Photo Albums |
| :---: | :---: | :---: |
| ![Wedding Photography](apps/web/public/images/wedding-768.webp) | ![Personalised Photo Frame](apps/web/public/images/frame-768.webp) | ![Wedding Photo Album](apps/web/public/images/album-768.webp) |
| **Canvas Wall Art** | **Photo Mugs** | **Pre-Wedding Portfolio** |
| ![Canvas Wall Art](apps/web/public/images/canvas-768.webp) | ![Photo Mug](apps/web/public/images/mug-768.webp) | ![Pre-Wedding Portfolio](apps/web/public/images/pre-wedding-768.webp) |

> **Note:** Development imagery and 50-product catalogue fixtures are clearly labelled. Final B2World-approved product photography, legal copy, pricing, and brand assets are tracked under [docs/decisions.md](docs/decisions.md).

---

## 3. Design System & UX Standards

| Token | Hex | Usage |
| --- | --- | --- |
| **Warm Ivory** | `#F4EFE8` | Primary editorial page surface |
| **Charcoal** | `#171717` | Primary text, headers, high-contrast buttons |
| **Muted Gold** | `#B69A78` | Restrained luxury accents, active rules, highlights |
| **White** | `#FFFFFF` | Cards, inputs, modals, crisp contrast surfaces |
| **Soft Beige** | `#E8DED2` | Secondary surfaces, borders, subtle dividers |

- **Typography:** Self-hosted variable **Playfair Display** (headings) and **Inter** (body/UI) via `@fontsource-variable/*`.
- **UI Principles:** Editorial layouts, restrained transitions (`prefers-reduced-motion: reduce`), zero gratuitous gradients/glassmorphism, semantic HTML, visible keyboard focus, WCAG 2 A/AA contrast.
- **Mandatory Responsive Viewports:** Every customer, Admin, and Super Admin page is verified at **`360`, `390`, `430`, `768`, `1024`, `1366`, `1440`, and `1600 px`** with zero horizontal overflow.

---

## 4. Technology Stack & Architecture

**Architecture pattern:** Modular monolith in an npm workspace serving frontend static assets (`apps/web/dist/`) and backend REST APIs (`/api/v1/*`) from a **single HTTPS origin**.

```mermaid
flowchart LR
  Browser["Customer / Admin / Super Admin Browser"] -->|"Same-Origin HTTPS + HttpOnly Cookies"| API["Express 5 Server (apps/api)"]
  API -->|"Static SPA + Fallback"| Web["React 19 + Vite 7 Build (apps/web/dist)"]
  API -->|"Prisma ORM 6.19 (Serializable Tx)"| DB["PostgreSQL 16+ (75 Models, 12 Migrations)"]
  API -->|"Owner-Checked I/O"| Files["Private Uploads / Designs (Volume now, S3/R2 planned)"]
  API -->|"Sharp (libvips)"| Img["Image Validation, Resize & Enhance"]
  API -->|"Pending Credentials"| Ext["Razorpay (D07) · OpenAI (D10) · Email/WhatsApp (D13) · GA4 (D14)"]
```

| Layer | Technologies |
| --- | --- |
| **Frontend (`apps/web`)** | React 19, TypeScript (strict), Vite 7, React Router 7, Tailwind CSS 4, Radix UI / shadcn-style primitives, Lucide React |
| **Backend (`apps/api`)** | Node.js `>= 22.12`, Express 5, TypeScript (strict), Zod 3 validation, Helmet security headers, `sharp` image processing |
| **Database** | PostgreSQL 16+, Prisma ORM `6.19.x`, 12 versioned SQL migrations, append-only audit triggers, `CHECK` constraints |
| **Auth & Security** | Scrypt password hashing, `HttpOnly` `SameSite=Lax` session cookies, CSRF double-submit token + `Origin` checks, RBAC, rate limiting |
| **Testing & Quality** | TypeScript strict typecheck, ESLint 9, Playwright Chromium + `@axe-core/playwright` across 8 viewports |
| **Hosting Target** | **Render** (single-origin Node Web Service + managed PostgreSQL; see [Section 13](#13-render-deployment-guide)) |

---

## 5. Repository Structure

```text
.
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma                # 75 models, 29 enums
│   │   │   ├── migrations/                  # 12 versioned SQL migrations
│   │   │   ├── seed.ts                      # Photography services/portfolio/gallery fixtures
│   │   │   ├── seed-catalogue.ts            # 10 collections, 50 products fixture catalogue
│   │   │   └── provision-super-admin.ts     # Secure one-time owner provisioning CLI
│   │   └── src/
│   │       ├── server.ts                    # Express app, trust proxy, SPA serving, graceful shutdown
│   │       ├── db.ts                        # Prisma client singleton
│   │       ├── http/errors.ts               # ApiError, Zod & Prisma error mapping
│   │       └── modules/                     # 15 domain modules:
│   │           ├── access/                  # Staff sessions, RBAC, Super Admin governance
│   │           ├── account/                 # Customer profile, addresses, preferences
│   │           ├── admin/                   # 23-module Admin console, CMS & settings APIs
│   │           ├── analytics/               # 9-module zero-PII internal analytics & CSV export
│   │           ├── audit/                   # Append-only AdminActivityLog & AuditLog helpers
│   │           ├── auth/                    # Register, login, logout, reset, scrypt, rate-limit
│   │           ├── bookings/                # Availability, holds, bookings & offline ops
│   │           ├── catalogue/               # Products, variants, wishlist, uploads, customisation
│   │           ├── commerce/                # Cart, quotes, checkout, Razorpay, webhooks, refunds
│   │           ├── community/               # Private gallery, shares, reviews, FAQ, support
│   │           ├── marketing/               # Offers, coupons, referrals, loyalty, highlights
│   │           ├── notifications/           # Templates, consent queue, newsletter
│   │           ├── photography/             # Services, packages, portfolio, public gallery
│   │           ├── rewards/                 # Coin ledger, expiry, Watch & Earn, 5 games
│   │           └── studio/                  # AI Product Studio, sharp edits, print validation
│   └── web/
│       ├── public/
│       │   ├── images/                      # Responsive WebP photography & product assets
│       │   ├── robots.txt                   # Blocks private/admin/checkout indexing
│       │   └── sitemap.xml                  # Public sitemap (replace domain placeholder)
│       └── src/
│           ├── app/                         # Router, Header/SearchDialog, Footer, PageLifecycle
│           ├── components/                  # Reusable design-system primitives & states
│           ├── styles/                      # Semantic CSS variables & responsive layouts
│           └── features/                    # 12 feature directories:
│               ├── account/   admin/   auth/   commerce/   community/   home/
│               └── marketing/ photography/ rewards/ shop/ studio/ super-admin/
├── docs/                                    # Architecture, DB, API, PRD tracker, Phase 01–14 reports
├── scripts/
│   ├── ensure-local-db.mjs                  # Local PostgreSQL auto-start & stale-PID recovery
│   ├── predeploy.mjs                        # Mode-aware cloud migration (with retry) & non-prod seeding
│   ├── check-preview.mjs                    # Preview environment safety guard
│   ├── verify-store-preview.mjs             # 50-product R2 storefront verification
│   └── verify-phase01.mjs … verify-phase13.mjs
├── .env.example                             # Template (zero real secrets)
├── render.yaml                              # Render Blueprint (Web Service + PostgreSQL 16)
```

---

## 6. Application Routes (Sitemap)

| Area | Routes |
| --- | --- |
| **Storefront & Info** | `/`, `/about`, `/contact`, `/faq`, `/feedback`, `/policies/privacy`, `/policies/terms`, `/policies/shipping`, `/policies/refunds` |
| **Photography** | `/photography`, `/photography/:serviceSlug`, `/photography/:serviceSlug/book`, `/portfolio`, `/portfolio/:projectSlug`, `/gallery`, `/gallery/:albumSlug` |
| **Shop & Customisation** | `/shop`, `/shop/category/:categorySlug`, `/shop/compare`, `/shop/products/:productSlug`, `/shop/products/:productSlug/customise` |
| **Cart & Checkout** | `/cart`, `/checkout`, `/payment/:reference` |
| **AI Product Studio** | `/studio` |
| **Rewards & Marketing** | `/offers`, `/rewards`, `/rewards/watch`, `/rewards/games` |
| **Auth** | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` |
| **Customer Account** | `/account`, `/account/profile`, `/account/addresses`, `/account/settings`, `/account/orders`, `/account/orders/:id`, `/account/bookings`, `/account/bookings/:id`, `/account/gallery`, `/account/gallery/:albumId`, `/gallery/share/:token`, `/account/coins`, `/account/referrals`, `/account/wishlist`, `/account/support`, `/account/support/:id` |
| **Admin Dashboard** | `/admin/login`, `/admin`, `/admin/:module` *(23 PRD modules)* |
| **Super Admin** | `/super-admin/login`, `/super-admin`, `/super-admin/:section` *(`activity`, `suspicious`, `admins`, `roles`, `security`, `config`)* |

---

## 7. Core End-to-End Workflows

### A. E-Commerce Checkout, Inventory & Payment Verification
```mermaid
sequenceDiagram
  actor C as Customer
  participant API as Express API
  participant DB as PostgreSQL (Serializable)
  participant GW as Razorpay (Pending D07)
  C->>API: POST /api/v1/cart/quote (address, coupon, coins)
  API-->>C: Server-authoritative totals (tax, shipping, discounts)
  C->>API: POST /api/v1/checkout (Idempotency-Key)
  API->>DB: Reserve stock + hold coins + create Order & PaymentIntent + immutable snapshots
  alt Online Payment
    API->>GW: Create gateway order
    GW-->>API: POST /api/v1/webhooks/razorpay (raw body HMAC-SHA256)
    API->>DB: Deduplicate ProviderEvent -> confirm Payment, Order & coin redemption
  else COD (when MEMENTO_ENABLE_COD=true)
    API->>DB: Confirm COD order (payment remains PENDING until collected)
  end
```

### B. Photography Booking & Double-Booking Prevention
1. Customer selects service → package → date/time slot → event location/requirements → optional reference photos & add-ons → summary.
2. Server validates availability, blocked dates, and resource capacity inside a **`Serializable` transaction** backed by partial-unique constraints on `BookingAllocation`.
3. Pending holds expire after `MEMENTO_BOOKING_HOLD_MINUTES` (default `30 min`), automatically freeing slots.
4. Advance (`MEMENTO_BOOKING_ADVANCE_PERCENT`, default `30%`) or full payment uses the verified Phase 05 payment infrastructure.

### C. AI Product Studio & Print-Quality Gate
1. Customer picks a product type, uploads a photo (validated & re-encoded with `sharp` outside `public/`), optionally enters prompt/style/template.
2. Local `sharp` editing (crop, resize, enhance, rotate) works immediately; external AI generation stays honestly gated (`503`) until `AI_IMAGE_PROVIDER` + `OPENAI_API_KEY` are supplied.
3. Before purchase, designs pass **product-specific print-quality checks** (dimensions, resolution, aspect ratio). Screen previews are never treated as print-ready files.

### D. Reward Coins, Watch & Earn, Play & Earn
- Every credit, debit, expiry, redemption, and reversal writes an immutable `CoinTransaction` row inside a transaction-locked `CoinWallet` (`balance >= 0` enforced by PostgreSQL `CHECK` constraints).
- Watch & Earn validates server-tracked playback sessions and daily caps.
- All 5 games (**Spin the Wheel**, **Scratch Card**, **Daily Check-in**, **Memory Matching**, **Quiz Challenge**) determine outcomes/scores exclusively on the backend.

### E. Admin & Super Admin Append-Only Audit Trail
- Every administrative mutation writes actor ID/name, action, module, affected record, redacted before/after JSON, timestamp, IP/session context, approval status, and reason into `AdminActivityLog`.
- Ordinary Admins cannot alter or delete logs; API blocks edits/deletes (`405`) and PostgreSQL triggers enforce append-only immutability. Eligible non-financial reversals create new compensating audit records.

---

## 8. Database Design (PostgreSQL + Prisma)

Schema: [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma) — **75 models**, **29 enums**, and **12 versioned SQL migrations**.

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ RolePermission : grants
  User ||--o{ Session : holds
  User ||--o{ Order : places
  User ||--o{ Booking : books
  User ||--|| CoinWallet : owns
  CoinWallet ||--o{ CoinTransaction : records
  Product ||--o{ ProductVariant : defines
  ProductVariant ||--|| Inventory : tracks
  Order ||--o{ OrderItem : snapshots
  Order ||--o{ PaymentIntent : settles
  PaymentIntent ||--o{ Payment : captures
  Payment ||--o{ Refund : reverses
  PhotographyService ||--o{ ServicePackage : offers
  Booking ||--o{ BookingAllocation : locks
  GalleryAlbum ||--o{ GalleryImage : contains
  User ||--o{ AdminActivityLog : performs
```

### Models by Domain (75 total)

| Domain | Prisma Models |
| --- | --- |
| **Identity, Auth & RBAC (8)** | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `Session`, `AuthToken`, `CustomerAddress` |
| **Audit & Governance (2)** | `AdminActivityLog`, `AuditLog` |
| **Photography & Public Gallery (10)** | `MediaAsset`, `PhotographyService`, `ServicePackage`, `ServiceAddOn`, `ServiceReview`, `PortfolioProject`, `GalleryAlbum`, `GalleryImage`, `GalleryVideo`, `AboutContent` |
| **E-Commerce Catalogue & Customisation (10)** | `ProductCategory`, `Product`, `ProductVariant`, `ProductImage`, `Inventory`, `ProductReview`, `WishlistItem`, `RecentlyViewed`, `CustomerUpload`, `SavedCustomisation` |
| **Cart, Orders, Payments & Refunds (13)** | `Offer`, `Coupon`, `Cart`, `CartItem`, `Order`, `OrderItem`, `InventoryReservation`, `OrderStatusEvent`, `PromotionRedemption`, `PaymentIntent`, `Payment`, `Refund`, `ProviderEvent` |
| **Photography Bookings (6)** | `BookingResource`, `BookingAvailability`, `Booking`, `BookingAllocation`, `BookingPayment`, `BookingEnquiry` |
| **AI Product Studio (3)** | `AiStudioConfig`, `AiGenerationRequest`, `GeneratedDesign` |
| **Private Gallery, Reviews & Support (8)** | `GalleryGrant`, `GalleryShareLink`, `GalleryFavourite`, `Feedback`, `ContactEnquiry`, `SupportTicket`, `TicketMessage`, `FaqItem` |
| **Rewards, Games, Referrals & Loyalty (9)** | `RewardConfig`, `CoinWallet`, `CoinTransaction`, `VideoCampaign`, `VideoWatchSession`, `GameSession`, `ReferralRecord`, `LoyaltyConfig`, `LoyaltyMilestoneEvent` |
| **CMS, Settings & Notifications (6)** | `SiteContentBlock`, `SiteBanner`, `WebsiteSetting`, `NotificationRecord`, `NotificationDelivery`, `NewsletterSubscription` |

*(Total = **75 models**; counts verified directly against `schema.prisma`.)*

### Applied Migrations (12)
1. `20261225000100_photography_publication`
2. `20261225000200_gallery_categories`
3. `20261225000300_auth_accounts_audit`
4. `20261225000400_ecommerce_catalogue_customisation`
5. `20261225000500_cart_checkout_orders_payments`
6. `20261225000600_photography_bookings`
7. `20261225000700_ai_product_studio`
8. `20261225000800_private_gallery_reviews_support`
9. `20261225000900_rewards_coins_games`
10. `20261225001000_offers_referrals_loyalty_marketing`
11. `20261225001100_admin_cms_settings_notifications`
12. `20261225001200_notifications_newsletter_analytics`

### Key Database Integrity Safeguards
- Append-only triggers on `AdminActivityLog` and `AuditLog`.
- Non-negative wallet balance checks and unique idempotency keys on `CoinTransaction`, `ProviderEvent`, `RewardClaim`/game/video sessions.
- Database `CHECK` constraints preventing self-referrals (`no_self_referral`).
- Partial unique / transactional booking slot locking preventing concurrent double bookings.
- `Serializable` isolation for stock reservation, coupon redemption, coin debits, and refunds.

---

## 9. REST API & Security Architecture

Base path: `/api/v1` — full contracts in [docs/api-specifications.md](docs/api-specifications.md).

- **Health checks:** `GET /api/v1/health/live` (liveness) and `GET /api/v1/health/ready` (DB connectivity + preview seed check).
- **Sessions & CSRF:** Scrypt password hashing, `HttpOnly` `SameSite=Lax` cookies (`Secure` when `NODE_ENV=production` or on Render), CSRF token header validation, and strict `Origin` checks (with trailing-slash normalization and `RENDER_EXTERNAL_URL` fallback when explicit origins aren't set yet).
- **RBAC:** Database-backed `CUSTOMER`, `ADMIN`, and `SUPER_ADMIN` roles. Public registration always creates `CUSTOMER`. Super Admin accounts are protected (`403 SUPER_ADMIN_PROTECTED`) and privilege escalation is blocked (`403 PRIVILEGE_ESCALATION_BLOCKED`).
- **Rate limiting:** In-memory sliding buckets on auth, recovery, contact, newsletter, and AI endpoints *(place Redis or edge WAF in front before horizontal scaling)*.
- **Uploads & Private Media:** Stored outside `apps/web/public/` via `MEMENTO_PRIVATE_UPLOAD_DIR`, validated/re-encoded with `sharp`, served strictly via owner-checked routes with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
- **Webhooks:** `POST /api/v1/webhooks/razorpay` parses raw JSON bytes (`express.raw`) for timing-safe HMAC-SHA256 verification and idempotent `ProviderEvent` processing.
- **Headers & SEO:** Helmet CSP (`upgrade-insecure-requests` & HSTS in production), `robots.txt`, `sitemap.xml`, and `X-Robots-Tag: noindex` on SPA private routes.

---

## 10. Local Development Setup

### Prerequisites
- **Node.js** `>= 22.12`
- **PostgreSQL** `16+` (running as a service, or repo-local cluster on port `55483`)

### Quick Start
1. Copy [.env.example](.env.example) to `apps/api/.env` and set your local `DATABASE_URL` (and `MEMENTO_SHOW_FIXTURES=true` for development fixtures).
2. Install, migrate, seed, and launch:

```powershell
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:seed-catalogue
npm run dev
```

3. Open **`http://127.0.0.1:5173`** (Vite dev server proxying `/api` to Express on `http://127.0.0.1:3000`).

### Helpful Workspace Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Auto-starts local `55483` PostgreSQL (if configured) and runs API + Web concurrently |
| `npm run db:start` / `db:stop` / `db:status` | Manage/check the local `55483` PostgreSQL cluster via `scripts/ensure-local-db.mjs` |
| `npm run db:migrate` | Ensures local DB is reachable and runs `prisma migrate deploy` |
| `npm run db:seed` | Seeds photography services, portfolio & gallery fixtures (`NODE_ENV != production`) |
| `npm run db:seed-catalogue` | Seeds 10 collections / 50 sample products (`MEMENTO_SHOW_FIXTURES=true`) |
| `npm run db:provision-super-admin` | One-time Super Admin creation using `SUPER_ADMIN_*` env vars (remove vars after!) |
| `npm run typecheck` | Strict TypeScript check across API, seed scripts, and Web |
| `npm run lint` | ESLint across the workspace |
| `npm run build` | Builds `@memento/api` (`prisma generate && tsc`) and `@memento/web` (`vite build`) |
| `npm start` | Starts production Express server serving both `/api/v1` and `apps/web/dist` |

> **Windows tip:** Stop any running `npm run dev` server before running `npm run build` so `prisma generate` can replace `query_engine-windows.dll.node`. For persistent local PostgreSQL on Windows (surviving `Ctrl+C`), register it as a Windows Service or use the installed `postgresql-x64-18` service on port `5432`.

---

## 11. Environment Variables

See [.env.example](.env.example) for the complete template. Never commit `.env` files or secrets.

| Group | Variables | Required? |
| --- | --- | --- |
| **Core & DB** | `NODE_ENV`, `HOST`, `PORT`, `DATABASE_URL`, `TRUST_PROXY` | Yes (`TRUST_PROXY` auto-set to `1` on Render/prod/preview) |
| **Origins & Fixtures** | `MEMENTO_APP_ORIGIN`, `MEMENTO_ADMIN_ORIGIN`, `MEMENTO_SHOW_FIXTURES` | Recommended (fallback to `RENDER_EXTERNAL_URL` if unset) |
| **Private Storage** | `MEMENTO_PRIVATE_UPLOAD_DIR` | Yes in prod (Render Disk `/data/private-uploads`; S3 pending) |
| **Initial Super Admin** | `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_NAME`, `SUPER_ADMIN_PASSWORD` | One-time provisioning only — remove afterwards |
| **Commerce Defaults** | `MEMENTO_TAX_RATE_BPS`, `MEMENTO_ENABLE_COD`, `MEMENTO_BOOKING_ADVANCE_PERCENT`, `MEMENTO_BOOKING_HOLD_MINUTES` | Optional (defaults built in) |
| **Razorpay (`D07`)** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Pending B2World credentials |
| **AI Studio (`D10`)** | `AI_IMAGE_PROVIDER`, `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL`, `AI_REQUEST_TIMEOUT_MS` | Pending (`local_sharp` works with `none`) |
| **Messaging (`D13`)** | `RESEND_API_KEY` / `SMTP_HOST`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Pending credentials & HTTP dispatch adapter |
| **Public Web (`apps/web/.env`)** | `VITE_WHATSAPP_NUMBER`, `VITE_GA4_MEASUREMENT_ID` | Optional |

---

## 12. Testing & Verification

```powershell
npm run typecheck
npm run lint
npm run build
node scripts/verify-store-preview.mjs
npm run test:phase03   # … through test:phase13
```

- **Regression summary (Phase 14):** `test:phase03` through `test:phase13` all **passed (`exit 0`)** against real PostgreSQL + Playwright Chromium + axe WCAG 2 A/AA across all 8 mandatory widths (`360–1600 px`). `test:phase01` and `test:phase02` carry stale placeholder assertions for routes later replaced by real modules (documented in [docs/phase-14.md](docs/phase-14.md)).
- Browser scripts use installed Chrome/Edge or the path supplied via `BROWSER_PATH`.
- **Dependency audit note:** `npm audit --omit=dev` flagged 5 high-severity advisories requiring breaking major upgrades (`zod` v4, `prisma` v8 CLI) — scheduled for staging cycle; runtime JSON limits and Zod `.max()` bounds mitigate request exhaustion.

---

## 13. Render Deployment Guide

**Render** is the recommended host for THE MEMENTO (single-origin Express 5 + Vite build, managed PostgreSQL 16, native `sharp`, `12 MB` upload limits without serverless caps, and automatic background maintenance). See the full runbook in [docs/deployment-guide.md](docs/deployment-guide.md#7-render-deployment-runbook-recommended-host).

1. **Blueprint deploy:** In Render Dashboard, choose **New → Blueprint**, connect this GitHub repo, and apply [render.yaml](render.yaml). It provisions:
   - **Web Service (`the-memento`)**: builds with `npm ci --include=dev && npm run build`, runs `npm start` (executes `scripts/predeploy.mjs --if-cloud` to migrate & optionally seed before starting `node dist/server.js`), health check `/api/v1/health/ready`.
   - **PostgreSQL 16 (`the-memento-db`)**: automatically linked via `DATABASE_URL`.
2. **Environment modes:**
   - **Staging (default in `render.yaml`):** `NODE_ENV=staging`, `MEMENTO_SHOW_FIXTURES=true`, `HOST=0.0.0.0`. Full backend (login, signup, cart, bookings, Admin/Super Admin) works AND all 12 photography services + 10 collections + 50 products seed automatically on startup.
   - **Production *(requires explicit B2World approval)*:** Switch to `NODE_ENV=production`, `MEMENTO_SHOW_FIXTURES=false`, upgrade PostgreSQL to a paid plan (free Render DB expires after 30 days), mount a Render Disk at `/data/private-uploads` (`MEMENTO_PRIVATE_UPLOAD_DIR=/data/private-uploads`) or configure S3/R2, and set `MEMENTO_APP_ORIGIN` / `MEMENTO_ADMIN_ORIGIN`. Provision Super Admin once via `npm run db:provision-super-admin`, then remove `SUPER_ADMIN_*` variables.

---

## 14. PRD Status, Integrations & Pending Approvals

All application phases (**00–14**) plus the **R2 50-product storefront revision** are implemented. **Do not deploy to live production until the following items are resolved:**

| Category | Status | Details |
| --- | --- | --- |
| **Core Platform (Phases 00–14)** | Implemented & verified | Storefront, photography, auth/RBAC, catalogue, orders, bookings, studio UI/local edits, galleries, support, rewards, games, offers, Admin (23 modules), Super Admin, CMS, analytics |
| **Razorpay (`D07`)** | Adapter ready — credentials pending | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| **AI Image Generation (`D10`)** | Gated (`503`) — credentials pending | `AI_IMAGE_PROVIDER=openai`, `OPENAI_API_KEY`; local `sharp` edits already work |
| **Email & WhatsApp (`D13`)** | Queue & consent ready — adapter/creds pending | Outbound HTTP dispatch adapter + `RESEND_API_KEY`/`SMTP_*` & `WHATSAPP_*` |
| **S3-Compatible Storage** | Local disk active — adapter pending | Required before multi-replica cloud scaling |
| **Redis / WAF Rate Limiting** | In-memory active — multi-node pending | Required before running >1 app replica |
| **GA4 & Contact Info (`D14`)** | Ready — IDs/values pending | `VITE_GA4_MEASUREMENT_ID`, `VITE_WHATSAPP_NUMBER`, Admin Website Settings |
| **Legal, Domain & Rates (`D05`, `D06`, `D09`, `D15`)** | Drafts/defaults live — sign-off pending | Official policy copy, final shipping/tax/coin rates, replace `THE_MEMENTO_DOMAIN_PENDING` in `robots.txt`/`sitemap.xml` |
| **Governance Decisions (`D01`–`D16`)** | Pending B2World confirmation | Tracked in [docs/decisions.md](docs/decisions.md) |

---

## 15. Documentation Index

| Document | Description |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | Technical architecture & module boundaries |
| [docs/database-design.md](docs/database-design.md) | Database schema, constraints & transaction boundaries |
| [docs/api-specifications.md](docs/api-specifications.md) | REST API contracts & error protocol |
| [docs/sitemap.md](docs/sitemap.md) | Customer, Admin & Super Admin sitemap |
| [docs/role-permissions.md](docs/role-permissions.md) | RBAC permission matrix |
| [docs/ui-ux-guidelines.md](docs/ui-ux-guidelines.md) | Brand palette, typography & UX standards |
| [docs/wireframes.md](docs/wireframes.md) | Major page wireframes |
| [docs/integrations.md](docs/integrations.md) | Third-party integration requirements & credentials |
| [docs/decisions.md](docs/decisions.md) | Open B2World decisions (`D01`–`D16`) |
| [docs/implementation-plan.md](docs/implementation-plan.md) | Feature-wise roadmap & development approach |
| [docs/prd-requirement-tracker.md](docs/prd-requirement-tracker.md) | Full PRD requirement traceability matrix |
| [docs/deployment-guide.md](docs/deployment-guide.md) | Deployment, security, backups & Render runbook |
| [docs/storefront-50.md](docs/storefront-50.md) & [docs/storefront-revision.md](docs/storefront-revision.md) | R2 50-product storefront & preview revisions |
| [docs/phase-01.md](docs/phase-01.md) … [docs/phase-14.md](docs/phase-14.md) | Phase-by-phase implementation & verification reports |
