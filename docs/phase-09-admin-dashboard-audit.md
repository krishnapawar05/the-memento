# THE MEMENTO — Section 9 Compliance Audit (Complete Admin Dashboard)

**Date:** 2026-12-28  
**PRD Source:** Section 9 — Admin Dashboard (15 Overview Metrics, 23 Management Modules, 12 Content Controls)  
**Architecture:** Shared React operational shell (`apps/web/src/features/admin/`), Express.js management routers, PostgreSQL + Prisma ORM

> [!IMPORTANT]
> **RBAC Conflict Note:** The latest client meeting requests identical business-operation permissions for `ADMIN` and `SUPER_ADMIN`. Shared operational routes work identically for both roles while preserving restricted `SUPER_ADMIN`-only controls (`settings.restricted` — coin exchange rates, admin account provisioning, and append-only audit logs) per PRD §9 / §10 pending explicit B2World sign-off.

---

## 1. All 15 Dashboard Overview Metrics
Served from real PostgreSQL aggregates via `GET /api/v1/admin/dashboard/summary` and rendered as **clickable KPI cards** navigating directly to each management module ([admin-overview.tsx](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/web/src/features/admin/admin-overview.tsx)):

| # | Metric | Source / Calculation | Links To | Status |
|---|---|---|---|---|
| 1 | Total customers | `User` count with `CUSTOMER` role (excludes staff) | `/admin/customers` | **Implemented and verified** |
| 2 | Total orders | `Order` total count | `/admin/orders` | **Implemented and verified** |
| 3 | Total revenue | Sum of `Order.totalMinor` where `paymentStatus = PAID` (excludes unpaid COD) | `/admin/payments` | **Implemented and verified** |
| 4 | Pending orders | `PENDING_CONFIRMATION`, `CONFIRMED`, `IN_PRODUCTION` | `/admin/orders` | **Implemented and verified** |
| 5 | Completed orders | `orderStatus = DELIVERED` | `/admin/orders` | **Implemented and verified** |
| 6 | Total photography bookings | `Booking` count | `/admin/bookings` | **Implemented and verified** |
| 7 | Pending bookings | `PENDING_HOLD`, `PENDING_APPROVAL` | `/admin/bookings` | **Implemented and verified** |
| 8 | Total products | `Product` count (`status != ARCHIVED`) | `/admin/products` | **Implemented and verified** |
| 9 | Low-stock variants | `onHand - reserved <= reorderPoint` | `/admin/products` | **Implemented and verified** |
| 10 | Active offers | `Offer` active & within `[startsAt, endsAt)` | `/admin/offers` | **Implemented and verified** |
| 11 | Coins issued | `CoinTransaction` credits (`type != REVERSE_ORDER`) | `/admin/coins` | **Implemented and verified** |
| 12 | Coins redeemed | `RESERVE_ORDER` + `REDEEM_ORDER` sum | `/admin/coins` | **Implemented and verified** |
| 13 | AI generations | `AiGenerationRequest` count | `/admin/studio` | **Implemented and verified** |
| 14 | Customer feedback | `Feedback` total count | `/admin/feedback` | **Implemented and verified** |
| 15 | Payment & refund reports | Captured payment count/total + Refund count/total | `/admin/payments`, `/admin/refunds` | **Implemented and verified** |

Plus 4 live accessible bar charts (`Orders by status`, `Top products`, `Photography bookings by status`, `Customer feedback by status`).

---

## 2. All 23 Admin Management Modules

| # | Module | Route | Component | Status | Notes |
|---|---|---|---|---|---|
| 1 | Product Management | `/admin/products` | `ProductPublishing` | **Implemented and verified** | Create product + initial variant + inventory, edit, publish/archive |
| 2 | Category Management | `/admin/categories` | `SimpleListModule` | **Implemented and verified** | Live DB list/search; API CRUD in `catalogue/management-router.ts` |
| 3 | Order Management | `/admin/orders` | `OrdersManager` | **Implemented and verified** | Status updates, cancellation, tracking ref, audit log |
| 4 | Photography Services | `/admin/services` | `SimpleListModule` | **Implemented and verified** | Live DB list; API CRUD in `photography/management-router.ts` |
| 5 | Booking Management | `/admin/bookings` | `BookingsManager` | **Implemented and verified** | Search, status filter, Approve / Reject / Complete / Cancel actions |
| 6 | Gallery Management | `/admin/galleries` | `SimpleListModule` | **Implemented and verified** | Live DB list; grant/revoke/settings/share-revoke APIs live |
| 7 | Customer Management | `/admin/customers` | `CustomersModule` | **Implemented and verified** | Search, tier, coin balance, safe activate/deactivate |
| 8 | Feedback & Reviews | `/admin/feedback` | `FeedbackModerationModule` | **Implemented and verified** | Status/type filters, custom official response, product/service review moderation |
| 9 | Coupons & Offers | `/admin/offers` | `OffersManager` | **Implemented and verified** | Full campaign kind, flat/%, limits, schedule, stacking toggle |
| 10 | Reward Coin Management | `/admin/coins` | `CoinsManager` | **Implemented and verified** | Liability KPIs, wallet lookup, manual credit/debit, CSV report, Super Admin economics |
| 11 | Watch & Earn Management | `/admin/videos` | `VideosManager` | **Implemented and verified** | Create & pause/activate video campaigns |
| 12 | Game Management | `/admin/games` | `GamesManager` | **Implemented and verified** | Live status + Super Admin enable/disable toggles |
| 13 | AI Studio Settings | `/admin/studio` | `SimpleListModule` | **Implemented and verified** | Live generation log; config API in `studio/management-router.ts` |
| 14 | Homepage Content | `/admin/content` | `AdminCmsModuleView` | **Implemented and verified** | DB-backed `SiteContentBlock` CMS |
| 15 | Banner Management | `/admin/banners` | `AdminCmsModuleView` | **Implemented and verified** | Live homepage hero slider sync |
| 16 | Testimonials | `/admin/testimonials` | `FeedbackModerationModule` | **Implemented and verified** | Approved-only storefront sync |
| 17 | FAQ Management | `/admin/faqs` | `FaqsManager` | **Implemented and verified** | Create & publish FAQs to `/faq` |
| 18 | Contact Enquiries | `/admin/enquiries` | `AdminCmsModuleView` | **Implemented and verified** | Status handling & notes |
| 19 | Payment Management | `/admin/payments` | `SimpleListModule` | **Implemented and verified** | Razorpay credentials pending (`D07`) |
| 20 | Refund Management | `/admin/refunds` | `RefundsManager` | **Implemented and verified** | Idempotent partial/full refund request form + payment UUID picker |
| 21 | Reports & Analytics | `/admin/analytics` | `AdminCmsModuleView` | **Implemented and verified** | 9-module zero-PII PostgreSQL analytics + CSV export |
| 22 | Website Settings | `/admin/settings` | `AdminCmsModuleView` | **Implemented and verified** | Brand, contact, hours, announcement, policy CMS |
| 23 | Notification Management | `/admin/notifications` | `AdminCmsModuleView` | **Partially implemented** | Outbox/queue/in-app live; Email/WhatsApp HTTP dispatch pending (`D13`) |

---

## 3. Verification & Remaining Dependencies
- `npm run test:phase11` — verifies all 23 modules, live database metrics, CRUD/RBAC restrictions, audit entries, and responsive browser + axe WCAG AA matrix across **360–1600 px**.
- External credentials still pending: Razorpay (`D07`), S3 storage (`@aws-sdk/client-s3`), OpenAI (`D10`), Email/WhatsApp HTTP dispatch (`D13`), GA4 (`D14`), and B2World sign-off on `settings.restricted` RBAC.
