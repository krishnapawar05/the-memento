# Phase 13 | Notifications, Analytics, Dynamic Content and Cross-Module Integration

Completion report for Phase 13 of THE MEMENTO. Connects the storefront, customer account, Admin CMS and Super Admin governance layers with a consent-aware notification delivery queue, live newsletter subscriptions, all 9 PRD internal analytics modules with CSV export, privacy-safe GA4 instrumentation and verified cross-module consistency.

## Delivered features

### Notification queue, templates & honest provider gating
- **Database & migration** (`20261225001200_notifications_newsletter_analytics`):
  - Added `NotificationDelivery` (unique `idempotencyKey`, retry tracking, `attempts`, `maxAttempts`, `lastError`, `isMarketing`, `status`).
  - Added `NewsletterSubscription` (unique `email`, consent timestamp, `unsubscribedAt`, `status`).
- **Reusable templates** (`apps/api/src/modules/notifications/templates.ts`):
  - Supports all 15 event templates: `account_verification`, `password_reset`, `order_confirmation`, `payment_confirmed`, `payment_failed`, `order_status_changed`, `booking_confirmation`, `booking_approved`, `booking_rejected`, `booking_reminder`, `refund_status`, `reward_coin_tx`, `promotional_campaign`, `support_ticket_reply`, and `abandoned_cart`.
- **Delivery service & APIs** (`apps/api/src/modules/notifications/service.ts` & `router.ts`):
  - Deduplicates sends by `idempotencyKey`.
  - Enforces `marketingOptIn` / `whatsappOptIn` consent on marketing templates (`SKIPPED_NO_CONSENT`).
  - `IN_APP` marks `DELIVERED_IN_APP` immediately.
  - `EMAIL` and `WHATSAPP` remain honestly `PENDING_PROVIDER` when credentials (`RESEND_API_KEY` / `SMTP_HOST`, `WHATSAPP_API_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`) are absent — never claims external delivery succeeded without provider confirmation.
  - Admin endpoints: `GET /admin/notification-deliveries`, `POST /admin/notification-deliveries/enqueue` (audited), `POST /admin/notification-deliveries/process-queue`, and `GET /admin/newsletter`.

### Newsletter subscription
- Connected the shared Footer newsletter form (`apps/web/src/app/footer.tsx`) to live `POST /api/v1/newsletter/subscribe` with rate limiting, consent timestamp storage, and honest messaging about outbound mail provider readiness.
- Supports `POST /api/v1/newsletter/unsubscribe`.

### Full 9-module internal analytics & GA4
- `apps/api/src/modules/analytics/router.ts` (`GET /api/v1/admin/analytics/full` & `GET /api/v1/admin/analytics/export`):
  1. Sales analytics (paid orders, gross/net revenue, refunds, AOV, coupon & coin discounts)
  2. Customer acquisition (new & verified counts)
  3. Product performance (units sold & revenue from actual `OrderItem` rows)
  4. Conversion tracking (carts → orders → paid orders rates)
  5. Coupon performance (redemptions & total discount)
  6. Reward coin liability (outstanding active coins & monetary liability at current `coinValueMinor`)
  7. Photography booking analytics (total & by status)
  8. AI generation usage (by status & operation)
  9. Admin activity analytics (mutations by module)
- Zero private customer PII (emails, names, phones) exposed in analytics APIs or CSV exports.
- Upgraded `/admin/analytics` (`apps/web/src/features/admin/admin-cms-modules.tsx`) with 8 executive KPI cards, 4 accessible bar charts and CSV export button.
- Optional GA4 helper (`apps/web/src/lib/analytics.ts`) strictly gated on `VITE_GA4_MEASUREMENT_ID` and scrubbing any PII keys before calling `window.gtag`.

### Dynamic CMS storefront integration
- `Header` (`apps/web/src/app/header.tsx`) displays the published `WebsiteSetting.announcement` bar dynamically in Charcoal/Ivory when configured in Admin (hidden cleanly when blank).
- `Footer` (`apps/web/src/app/footer.tsx`) displays live approved contact details (`supportEmail`, `supportPhone`, `studioAddress`, `businessHours`) when configured in Admin.
- `LiveHomePage` fetches live approved testimonials (`GET /api/v1/testimonials`) and live active offers (`GET /api/v1/offers`).

## Verification

- `npm run db:generate`, `npm run typecheck`, `npm run lint`, and `npm run build`: **passed** (exit `0`).
- Migration `20261225001200_notifications_newsletter_analytics`: applied cleanly on local PostgreSQL (`127.0.0.1:55483`) and on fresh isolated schemas alongside all 11 prior migrations.
- `npm run test:phase13` (`scripts/verify-phase13.mjs`): **passed** (exit `0`):
  - Newsletter subscribe & unsubscribe persisted in PostgreSQL.
  - Notification deduplication (`replayed: true`), `IN_APP` delivery, marketing consent skip (`SKIPPED_NO_CONSENT`), and honest `PENDING_PROVIDER` status when email/WhatsApp keys are absent.
  - Cross-module consistency verified:
    - Feedback approval → credits `+25` coins AND surfaces on `GET /api/v1/testimonials`.
    - Order with coupon + coins → cancellation reverses inventory, coins (`25` restored), and coupon `usedCount` (`0`).
    - Admin Website Settings update → live announcement bar appears on `/` and approved email appears in `<footer>`.
  - Full 9-module analytics verified against real DB counts with zero customer email/name PII and CSV export (`text/csv`).
  - Playwright + axe WCAG 2 A/AA passed with zero overflow, zero violations and zero page errors across all 8 mandatory viewports (`360, 390, 430, 768, 1024, 1366, 1440, 1600 px`) on `/` and `/admin/analytics`.
- Visual screenshot inspection (`artifacts/phase-13/` at `390 px` and `1440 px`) passed with zero layout, clipping, contrast or wrapping issues.

## Required third-party credentials & setup notes

- **Email (Resend or SMTP):** set `RESEND_API_KEY` or `SMTP_HOST` (plus sender domain SPF/DKIM verification) once approved (`D13`).
- **WhatsApp Business API:** set `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `VITE_WHATSAPP_NUMBER` once approved (`D13`).
- **Google Analytics 4:** set `VITE_GA4_MEASUREMENT_ID` (`G-...`) once approved.
- **Payments & AI:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (`D07`), and `AI_IMAGE_PROVIDER=openai` + `OPENAI_API_KEY` (`D10`).
- **Storage & hosting:** S3-compatible bucket credentials and approved cloud hosting before production deployment.
- **Production deployment:** not executed; awaits approval.
