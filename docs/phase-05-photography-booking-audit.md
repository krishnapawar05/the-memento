# Section 5 — Photography Services & Booking System Compliance Report

Complete audit and verification of **THE MEMENTO** Section 5 (Photography Services, Packages, Availability, Double-Booking Prevention, Bookings, Offline Operations, Payments & Notifications).

---

## 1. 12 Photography Categories (All Implemented & DB-Backed)

Served via `GET /api/v1/services` and managed through `/api/v1/admin/services` (only `PUBLISHED` services render publicly):
1. Wedding (`weddings`)
2. Pre-wedding (`pre-wedding`)
3. Engagement (`engagement`)
4. Birthday (`birthday`)
5. Maternity (`maternity`)
6. Baby (`baby`)
7. Family (`family`)
8. Couple (`couple`)
9. Portrait (`portraits`)
10. Fashion (`fashion`)
11. Corporate (`corporate`)
12. Custom photography (`custom`)

---

## 2. 10 Customer Booking Requirements

| # | Requirement | Status | Frontend | Backend / DB | Verification |
| --- | --- | --- | --- | --- | --- |
| 01 | Select photography service | **Implemented and verified** | `services.tsx`, `booking-page.tsx` | `GET /services[/:slug]` | `test:phase06` |
| 02 | View available packages | **Implemented and verified** | `services.tsx`, `booking-page.tsx` | `ServicePackage` (`PUBLISHED`) | `test:phase06` |
| 03 | View package pricing | **Implemented and verified** | `booking-page.tsx` | Server-authoritative `amountMinor` + snapshot | `test:phase06` |
| 04 | Select preferred date & time | **Implemented and verified** | `booking-page.tsx` | `GET /bookings/availability` (auto-releases expired holds) | `test:phase06` |
| 05 | Submit event location & requirements | **Implemented and verified** | `booking-page.tsx` | Zod-validated `POST /bookings` | `test:phase06` |
| 06 | Upload reference photographs | **Implemented and verified** | `booking-page.tsx` | Private `POST /uploads` (`booking_reference`), owner-checked | `test:phase06` |
| 07 | Select add-on services | **Implemented and verified** | `booking-page.tsx` | `ServiceAddOn`, server-calculated subtotal | `test:phase06` |
| 08 | Pay advance or full amount | **Awaiting external credentials** *(Razorpay `D07`)* | `booking-page.tsx`, `my-bookings-pages.tsx` | `POST /bookings/:id/payment-order`, `/verify-payment` (HMAC) | Honesty-gated `503` when keys absent |
| 09 | Receive booking confirmation & notifications | **Implemented and verified** *(IN_APP)* / **Awaiting credentials** *(EMAIL/WA `D13`)* | `booking-page.tsx` | Unique `bookingNumber` + idempotent `booking_confirmation` notification | `test:phase06` |
| 10 | Track booking status | **Implemented and verified** | `my-bookings-pages.tsx` | `GET /bookings`, `GET /bookings/:id`, `/cancel`, `/reschedule` | `test:phase06` |

---

## 3. 8 Administrative Requirements

| # | Requirement | Status | Backend Endpoint | Audit Logged? |
| --- | --- | --- | --- | --- |
| 01 | Create & update photography packages | **Implemented and verified** | `POST/PUT /admin/service-packages` | Yes |
| 02 | Change package prices (retaining historical snapshots) | **Implemented and verified** | `PUT /admin/service-packages/:id` (`packageSnapshot` immutable) | Yes |
| 03 | Manage available dates & blocked time slots | **Implemented and verified** | `POST /admin/booking-availability` | Yes |
| 04 | Approve or reject bookings *(rechecks slot availability + transition guard + notifies customer)* | **Implemented and verified** | `POST /admin/bookings/:id/approve`, `/reject` | Yes |
| 05 | Update booking lifecycle status *(strict transition enforcement + releases allocation on cancel)* | **Implemented and verified** | `POST /admin/bookings/:id/status` (`COMPLETED`/`CANCELLED`) | Yes |
| 06 | Manage customer enquiries | **Implemented and verified** | `GET /admin/enquiries`, `PATCH /admin/enquiries/:id` | Yes |
| 07 | Add offline bookings *(shares exact double-booking prevention)* | **Implemented and verified** | `POST /admin/bookings/offline` | Yes |
| 08 | Record offline payments & refunds | **Implemented and verified** | `POST /admin/bookings/:id/payments/record` | Yes |

*(Admin list endpoint `GET /admin/bookings` also supports server-side filters: `search`, `status`, `paymentStatus`, `serviceSlug`, `from`, `to`.)*

---

## 4. Double-Booking Prevention & State Transitions

- **Database & Transaction Level:** `Serializable` isolation on `POST /bookings`, `POST /bookings/:id/reschedule`, `POST /admin/bookings/offline`, and `POST /admin/bookings/:id/approve`, backed by unique constraints on `BookingAllocation`.
- **Automatic Hold Release:** `releaseExpiredBookingHolds()` runs before availability queries and bookings so abandoned `PENDING_HOLD` slots never lock the calendar.
- **Explicit Conflict Checks on Approval & Reschedule:** Both verify `BookingAvailability.isBlocked` and check for conflicting `HELD`/`CONFIRMED` allocations before confirming or moving a slot.
- **Strict State Transitions:** `approve` and `reject` only allow transitions from `PENDING_APPROVAL` or `PENDING_HOLD`; `COMPLETED` only from `CONFIRMED`; `CANCELLED` only from `PENDING_HOLD`, `PENDING_APPROVAL`, or `CONFIRMED` (returning `409 INVALID_TRANSITION` otherwise).

---

## 5. Verification Results & Pending External Dependencies

- **Automated Verification:** `npm run typecheck`, `npm run lint`, `npx tsc -p apps/api/tsconfig.json`, `npm run build -w @memento/web`, and **`npm run test:phase06`** (isolated PostgreSQL schema + concurrent double-booking race test + Chromium + axe WCAG across all 8 viewports `360–1600 px`).
- **Pending Credentials / Approvals:**
  - Live Razorpay advance/full booking payments (`D07`).
  - Outbound email/WhatsApp dispatch adapter & credentials (`D13`).
  - Official B2World photography package prices, studio working hours/time zone, and cancellation/refund policy copy (`D08`).
