> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

# REST API specifications

**Status: proposed contract for implementation.** Base path `/api/v1`, JSON plus scoped direct media upload. Route templates use `:id`. Customers use same-origin sessions, CSRF-protected mutations and ownership checks. Staff requests also require domain permissions from the [matrix](role-permissions.md). Provider webhooks use provider authentication on the raw request, independent of browser sessions.

## Protocol

- Use JSON error objects `{ error: { code, message, fieldErrors?, requestId } }`. Use 400 for malformed input, 401 for missing auth, 403 for denied capabilities, 404 for absent or inaccessible private resources, 409 for conflicting transitions/stock/idempotency, 422 for business validation, 429 for limits, and 503 for retryable service issues. Return 201 when resources are created, 202 for accepted asynchronous actions, and 204 for no-content success. Errors omit internal/provider details.
- Lists use `limit`, opaque `cursor` and allowlisted filters/sort. Response shape `{ items, nextCursor }`. Date-times are ISO UTC; prices use `{ amountMinor: "12500", currency: "…" }`. Stable IDs identify resources, and mutation responses return safe projections.
- Require `Idempotency-Key` on checkout, booking submission, AI generation, refund requests and reward claims. Scope it by actor and operation; replay the same request using the canonical result and return 409 for a changed body. Use version/conditional edits for concurrent staff configuration changes. Forward a correlation ID and honour provider-specific callback retry behaviour after durable event recording.
- Use runtime validation for body, path, query and callback fields. Document payload limits, allowed enums, access scopes, representative examples and contract cases in versioned OpenAPI during the assigned implementation phases.

## Customer and public endpoints

| Method / resource | Access | Contract |
| --- | --- | --- |
| POST `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/verify-email`, `/auth/password/reset-request`, `/auth/password/reset` | Public initiation; protected logout | Identity fields, opaque recovery/verification token where relevant. Create/rotate/revoke session; neutral account recovery responses. |
| GET/PATCH `/me`; GET/POST/PATCH/DELETE `/me/addresses[/:id]` | Self | View/update profile, preferences and owner-scoped addresses. |
| GET `/products`, `/products/:slug`, `/categories`, `/offers` | Public | Published products, search/filters, variants, image metadata, ratings, related/recommended and discovery feeds. Price and eligibility checked again at quote. |
| GET `/content/:key`, `/portfolio[/:slug]`, `/galleries[/:slug]` | Public | Approved page content, sorted project/category/album results and public derivatives. |
| GET `/services[/:slug]`, `/services/:slug/packages`, `/availability` | Public | Date range, package ID and optional preferences → bookable intervals in business time zone. |
| POST/GET `/bookings`; GET `/bookings/:id`; POST `/bookings/:id/payment-intents` | Self | Package, start, event details, add-ons and owned references → booking/hold state and approved payment step. |
| GET `/me/galleries[/:id]`; POST `/gallery-shares/redeem`; POST `/me/galleries/:id/shares`; PUT/DELETE `/me/gallery-favourites/:imageId`; GET `/gallery-images/:id/download` | Self/scoped grant | Return media references after access check; issue short-lived delivery link only when scope permits. |
| POST `/uploads`; POST `/uploads/:id/complete`; GET `/uploads/:id` | Self/staff per purpose | Declare purpose, proposed MIME/size and checksum → upload job and grant. Completion starts server inspection; assets remain unusable until ready. |
| GET `/studio/templates`; POST `/studio/generations`; GET `/studio/generations[/:id]`; GET/POST `/designs`; GET/PATCH `/designs/:id`; POST `/designs/:id/print-validation` | Self for saved data | Prompt, template, operation, owned uploads, variant and idempotency → accepted request and poll URL. Edits create immutable versions; subsequent validates print eligibility. |
| GET `/cart`; POST `/cart/items`; PATCH/DELETE `/cart/items/:id`; POST `/cart/quote` | Self | Accept variant, quantity and optional design version. Quote using address/delivery method, coupon and coin intent; include expiry, currency, line items, exclusions and totals. |
| POST `/checkout`; GET `/orders[/:id]`; GET `/orders/:id/receipt` | Self | Accept cart version, quote selection and optional accepted totals. Freeze order and create payment intent. Return order and payment reference; 409 for stale quote/stock. |
| GET `/payment-intents/:reference`; POST `/payment-intents/:reference/attempts`; POST `/payment-intents/:reference/verify` | Owned intent | Start/retry gateway attempt if allowed, return public gateway fields or pending state; verify submitted provider reference/server receipt before updating. |
| GET `/me/wishlist`, `/me/recently-viewed`; PUT/DELETE `/me/wishlist/:productId`; POST `/me/recently-viewed` | Self | Wishlist and recent-view history. Comparison can use public product projections. |
| GET `/reward-activities`, `/video-campaigns`; GET `/me/coins`, `/me/coin-transactions`; POST `/video-campaigns/:id/sessions`, `/game-sessions` | Public discovery, protected earning/account | Available rewards, balance/ledger and expiring per-user activity sessions. |
| POST `/video-sessions/:id/progress`, `/game-sessions/:id/actions`, `/reward-claims`; POST `/me/referrals` | Self / verified provider as applicable | Bind evidence to issued session, decide reward server-side and append ledger once. Return claim status, earned amount and resulting balance. |
| GET/POST `/reviews`; POST `/feedback`, `/contact-enquiries`; GET/POST `/support-tickets`, `/support-tickets/:id/messages` | Approved reviews public; self/staff writes as applicable, rate-limited public contact | Subject ID/type, review rating/text and owned ready attachments; ticket actions scoped to customer/staff. |
| POST `/newsletter/subscriptions`; GET/PATCH `/me/notification-preferences`; GET `/me/notifications` | Consent-based subscription, otherwise self | Consent state/preferences and notification list. |

## Staff and provider endpoints

| Routes | Operations and permission boundaries |
| --- | --- |
| `/admin/products`, `/admin/categories`, `/admin/inventory` | List/create/edit with explicit audited inventory adjustment and reason. |
| `/admin/orders`, `/admin/bookings`, `/admin/services`, `/admin/packages`, `/admin/availability` | Search, configure, create offline and run explicit status/approval verbs, with audit and conflict detection. |
| `/admin/galleries`, `/admin/portfolio`, `/admin/customers` | Manage gallery access/visibility, customer statuses and authorised operational records. |
| `/admin/reviews`, `/admin/feedback`, `/admin/enquiries`, `/admin/support-tickets` | Moderation, queue processing, customer response and approval states. |
| `/admin/offers`, `/admin/coupons`, `/admin/rewards/*`, `/admin/studio/*` | Manage offers and scheduled activation, wallet adjustments with reason, activity/video/game configuration and studio settings. |
| `/admin/content`, `/admin/settings`, `/admin/notifications`, `/admin/reports` | Draft/publish, allowlisted configuration, template maintenance and governed reports. |
| `/admin/payments`, `/admin/refunds` | Inspect, reconcile and initiate/approve allowed refunds. External refund work async. |
| `/super-admin/admins`, `/super-admin/roles`, `/super-admin/settings`, `/super-admin/approvals` | Govern access, restricted settings, and approval decisions; append audit entries. |
| GET `/super-admin/activity[/:id]`, `/super-admin/security-events`; POST `/super-admin/activity/exports`, `/super-admin/activity/:id/reversions` | Filter by actor/date/module, redact before/after, export or revert under eligible policy. |
| POST `/webhooks/:provider` | Verify raw payload signature (or provider-specific auth), deduplicate, acknowledge durable receipt and process idempotently. Reject unknown providers and invalid signatures. Confirm final status/amount/currency server-side. |
| GET `/health/live`, `/health/ready` | Minimal status with dependency details internal to hosting/monitoring. |

Staff collections use GET/POST for listing/creating, GET/PATCH on IDs for reading/updating, and POST on explicit actions for approval, publishing, status transitions, adjustments and other commands. Only resources with defined safe archive/delete policies support deletion.

## High-risk request shapes

| Operation | Required intent | Canonical response and important checks |
| --- | --- | --- |
| Checkout | `{ cartVersion, quoteId, deliveryOptionId, addressId, paymentMethod }` | `{ orderId, status, paymentReference, totals }`. Lock/requote, verify ownership, prepare exactly one order for that cart version. |
| Payment verification | `{ attemptId, providerPaymentId, providerProof }` as appropriate to gateway | `{ status, orderId?, bookingId?, canRetry }`. Browser fields only trigger verification; verified provider data drives state. |
| Booking | `{ packageId, startsAt, eventLocation, requirements, addOnIds, uploadIds }` | `{ bookingId, status, holdExpiresAt?, paymentReference? }`. Reject unavailable resource and use approved quote/payment sequence. |
| AI generation | `{ operation, productVariantId, uploadIds, prompt?, styleId?, templateId? }` | `{ requestId, status, statusUrl }`. Validate capability, required consent, owned inputs and quota before dispatch. |
| Reward claim | `{ activityId, sessionId }` | `{ claimId, status, coinsAwarded, balance }`. Source evidence and award amount are server-owned. |
| Refund | `{ paymentId, amountMinor, reason }` | `{ refundId, status }`. Check permission/approval and captured less already reserved/refunded amount. |

## Phase 01 implemented API

The local Express foundation implements GET /api/v1/health/live with HTTP 200 and a JSON status of ok. Unknown API paths return HTTP 404 with NOT_FOUND. All remaining API contracts above are planned.

## Phase 02 implemented photography API

| Endpoint | Implemented contract |
| --- | --- |
| GET /api/v1/services | Published services and approved-for-public covers, sorted by editorial position |
| GET /api/v1/services/:slug | Intro, package features/price/duration, add-ons, related projects, and approved visible reviews |
| GET /api/v1/portfolio | Category filter, page and limit, ordered project cards and available categories |
| GET /api/v1/portfolio/:slug | Project story, related service and linked public album preview |
| GET /api/v1/galleries | Public image page with category, album, page and limit, available categories and optional approved videos on page one |
| GET /api/v1/gallery-images/:id | Public image by ID, subject to the same album, rights and publication checks as listings |
| GET /api/v1/content/about | Published story, studio details and team content |

Public listings return `items` plus `nextPage` where paginated. Gallery filters include service-derived categories plus Events and Product photography overrides. Phase 02 preview records require `MEMENTO_SHOW_FIXTURES=true` outside production.

Staff resources under `/api/v1/admin/` include `services`, `service-packages`, `service-add-ons`, `portfolio`, `gallery-albums`, `gallery-images`, `gallery-videos`, `media-assets` and `about`. GET lists at most 25 rows per page. GET by ID returns an ETag. POST creates, PUT replaces editable fields, and DELETE archives content or clears public media rights. All require an active scoped session. Mutations additionally require the approved Origin and `X-Change-Reason`. PUT and DELETE require `If-Match`; an absent or stale version returns 428 or 412. Each committed mutation appends its actor, session, before/after, reason and request ID in the same database transaction.

The permission codes are `photography.manage`, `portfolio.manage`, `gallery.manage` and `content.edit`. The guard reads current grants from PostgreSQL. Session issuance, role-management endpoints, moderation writes and Admin screens are outside this phase.
