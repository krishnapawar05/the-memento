# Phase 06 | Photography booking system

Extends the Phase 02 photography services module while preserving Phases 01–05 design system, navigation, auth/RBAC/audit, catalogue/customisation and commerce/payment infrastructure.

## Implemented features

| Area | Implementation |
| --- | --- |
| Step-by-step booking flow | [Booking page](../apps/web/src/features/photography/booking-page.tsx) (`/photography/:serviceSlug/book`): 4-stage responsive flow covering service switching, package selection & pricing, add-ons, preferred date, live available/blocked time slots, event location, requirements, private reference photo uploads (reusing Phase 04 `sharp`-validated `/api/v1/uploads` with `purpose: "booking_reference"`), advance vs full payment choice, summary, `Idempotency-Key` submission, and confirmation reference card. |
| My Bookings | [My bookings pages](../apps/web/src/features/photography/my-bookings-pages.tsx) (`/account/bookings`, `/account/bookings/:id`): Upcoming vs History views, booking details, reference number, booking & payment statuses, payment summary, eligible cancellation (releasing allocated slot), and atomic rescheduling. |
| Double-booking prevention & hold expiry | [Bookings API](../apps/api/src/modules/bookings/router.ts), [shared helpers](../apps/api/src/modules/bookings/shared.ts) & [migration](../apps/api/prisma/migrations/20261225000600_photography_bookings/migration.sql): PostgreSQL partial unique index `BookingAllocation_no_double_booking` on `(resourceId, slotDate, startTime) WHERE status IN ('HELD', 'CONFIRMED')` paired with Serializable transactions. Expired `PENDING_HOLD` allocations (`MEMENTO_BOOKING_HOLD_MINUTES`, default 30 min) are automatically released before checking availability or creating bookings. |
| Admin booking & availability ops | [Management router](../apps/api/src/modules/bookings/management-router.ts): RBAC-protected (`booking.manage`, `booking.approve`) endpoints for `/admin/booking-resources`, `/admin/booking-availability` (block/open dates & slots), `/admin/bookings`, `/admin/bookings/offline`, `/admin/bookings/:id/approve`, `/reject`, `/payments/record` (advance/full payments & refunds), and `/admin/enquiries` — every mutation writes an append-only `AdminActivityLog` record. |
| Advance & full payments | Reuses Phase 05 Razorpay helpers (`/bookings/:id/payment-order`, `/bookings/:id/verify-payment`) with configurable advance percentage (`MEMENTO_BOOKING_ADVANCE_PERCENT`, default `30%`). Honestly returns `503 GATEWAY_NOT_CONFIGURED` when Razorpay credentials are absent and holds bookings as `PENDING_APPROVAL` instead of simulating fake payments. |

## Database schema & migration

Migration `20261225000600_photography_bookings` adds `BookingResource`, `BookingAvailability`, `Booking`, `BookingAllocation` (with `BookingAllocation_no_double_booking` partial unique index), `BookingPayment`, and `BookingEnquiry`, plus date/time format and non-negative monetary `CHECK` constraints. Added `booking.manage` and `booking.approve` permissions to [roles.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/modules/auth/roles.ts).

## Verification

| Check | Result |
| --- | --- |
| `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run build` | Passed (`exit 0`) |
| `npm run db:migrate` (local dev Postgres on port `55483`) | Passed — migration `20261225000600_photography_bookings` applied |
| `npm run test:phase06` ([verify-phase06.mjs](../scripts/verify-phase06.mjs)) | Passed — past-date rejection (`422`), concurrent double-booking race (`Promise.all` yielding exact one `201` & one `409`), IDOR ownership (`404`), honest `503` Razorpay gating, blocked slot rejection (`409`), expired-hold release, Admin approve/payment/refund/over-refund (`422`)/offline booking/enquiry + append-only audit, and **3 routes × 8 viewports (`360`–`1600 px`)** with axe WCAG A/AA checks |
| Visual spot-check | Reviewed `_photography_weddings_book-1440.png`, `_account_bookings-1440.png`, and `_photography_weddings_book-390.png` under `artifacts/phase-06/` |

## Pending policies & credentials

- **Razorpay credentials (`D07`):** Live/sandbox online booking payments await `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
- **Booking policy defaults (`D08`):** Default daily studio slots (`09:00–12:00`, `13:00–16:00`, `17:00–20:00`), `30%` advance, and `30`-minute hold expiry are configurable development defaults pending B2World studio operations approval.
- **No production deployment was made.**
