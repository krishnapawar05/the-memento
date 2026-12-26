# Phase 05 | Shopping cart, checkout, order management and payment integration

Preserves Phases 01–04 design system, navigation, photography, authentication/RBAC/audit, catalogue and customisation studio.

## Implemented features

| Area | Implementation |
| --- | --- |
| Shopping cart | [Cart page](../apps/web/src/features/commerce/cart-page.tsx) (`/cart`) & [commerce API](../apps/api/src/modules/commerce/cart-checkout-router.ts): PostgreSQL-backed persistent cart for signed-in customers (`Cart` + `CartItem`, partial unique active cart per user), guest `localStorage` queue with server-repriced merge on sign-in, variant & saved-design previews, live stock validation, quantity update & removal, subtotal, and delivery/tax checkout handoff. Product detail `Add to Cart` / `Buy Now` and customiser `Add design to bag` are wired to the cart workflow. |
| Checkout & server quotes | [Checkout page](../apps/web/src/features/commerce/checkout-page.tsx) (`/checkout`) & [pricing rules](../apps/api/src/modules/commerce/pricing.ts): saved address selection, delivery options (`standard` / `express`), server-side coupon evaluation (`Offer` + `Coupon`), coin-redemption integration placeholder (`coinDiscountMinor: 0`, `rewardsAvailable: false`), tax & shipping calculation, policy acknowledgement, and `Idempotency-Key` order placement. |
| Razorpay integration & webhooks | [Razorpay helper](../apps/api/src/modules/commerce/razorpay.ts) & [webhook router](../apps/api/src/modules/commerce/webhook-router.ts): official Razorpay REST order/payment/refund integration using env-only secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`). Raw-body HMAC-SHA256 webhook signature verification (`POST /api/v1/webhooks/razorpay`), idempotent `ProviderEvent` deduplication, server-side payment verification (never trusts frontend callbacks alone), and no card storage. |
| Payment status & orders | [Payment status page](../apps/web/src/features/commerce/payment-status-page.tsx) (`/payment/:reference`) & [orders pages](../apps/web/src/features/commerce/orders-pages.tsx) (`/account/orders`, `/account/orders/:id`): independent `orderStatus` and `paymentStatus` tracking, immutable `OrderItem` & address snapshots, receipt endpoint (`/orders/:id/receipt`), tracking timeline (`OrderStatusEvent`), failed payment retry entry, and eligible customer cancellation releasing `HELD` inventory reservations. |
| Admin orders, payments & refunds | [Management router](../apps/api/src/modules/commerce/management-router.ts): RBAC-protected (`orders.operate`, `payments.read`, `refunds.approve`) endpoints for `/admin/orders`, `/admin/orders/:id/status`, `/admin/payments`, `/admin/payments/reconciliation`, and idempotent `/admin/refunds` (enforcing `SUM(pending + completed) <= captured` under Serializable transaction lock), with atomic append-only `AdminActivityLog` entries. |
| Database schema & migration | [Schema](../apps/api/prisma/schema.prisma) & [migration](../apps/api/prisma/migrations/20261225000500_cart_checkout_orders_payments/migration.sql): `Offer`, `Coupon`, `Cart`, `CartItem`, `Order`, `OrderItem`, `InventoryReservation`, `OrderStatusEvent`, `PromotionRedemption`, `PaymentIntent`, `Payment`, `Refund`, and `ProviderEvent` with reconciliation `CHECK` constraints and partial unique active cart index. |

## Guest-cart & coupon/coin integration rules

- **Guest cart:** Stores only `{ variantId, quantity, productSlug, productName, variantLabel }` in `localStorage` (`memento_guest_cart`). Prices, discounts, and stock are never trusted from the client; merging via `POST /api/v1/cart/merge` recomputes everything from PostgreSQL and caps quantities to available stock.
- **Promotions & coins:** Real `Offer`/`Coupon` tables and evaluation logic run in `/cart/quote` and `/checkout`. Full Admin campaign scheduling and Rewards coin redemption remain planned for their assigned phase.

## Verification

| Check | Result |
| --- | --- |
| `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run build` | Passed (`exit 0`) |
| `npm run db:migrate` (local dev Postgres on port `55483`) | Passed — migration `20261225000500_cart_checkout_orders_payments` applied |
| `npm run test:phase05` ([verify-phase05.mjs](../scripts/verify-phase05.mjs)) | Passed — cart stock checks, coupon quote, honest `503 GATEWAY_NOT_CONFIGURED` when Razorpay keys are absent, COD checkout + `Idempotency-Key` replay, reservation/cancel release, IDOR ownership (`404`), HMAC-SHA256 webhook signature rejection/capture/duplicate deduplication, Admin order status/reconciliation, idempotent partial & full refunds (plus over-refund rejection), and **5 routes × 8 viewports (`360`–`1600 px`)** with axe WCAG A/AA checks |
| Visual spot-check | Reviewed `_cart-1440.png`, `_checkout-1440.png`, `_account_orders-1440.png`, and `_checkout-390.png` under `artifacts/phase-05/` |

## External dependency blockers & limitations

- **Razorpay sandbox/live credentials pending (`D07`):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are not provisioned in this environment. Online payment methods (`UPI`, `CARD`, `NETBANKING`, `WALLET`) are intentionally disabled with `503 GATEWAY_NOT_CONFIGURED` rather than simulating fake successful payments. Automated webhook verification tested real HMAC-SHA256 signature verification, replay deduplication, and refund ledger math using a test-only secret; live Razorpay sandbox transactions remain blocked on credentials.
- **Shipping/tax defaults (`D05`, `D06`):** Standard (`₹149`, free over `₹2,500`), Express (`₹299`), and `12%` GST (`MEMENTO_TAX_RATE_BPS=1200`) are configurable development defaults pending B2World confirmation.
- **Reservation expiry job:** `InventoryReservation.expiresAt` is persisted; automated scheduled release of abandoned unpaid holds awaits the background job runner phase.
- **No production deployment was made.**
