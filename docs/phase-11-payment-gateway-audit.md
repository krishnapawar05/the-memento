# THE MEMENTO — Section 11 Compliance Audit (Payment Gateway Integration)

**Date:** 2026-12-28  
**PRD Source:** Section 11 — Payment Gateway Integration (6 Payment Options, 10 Payment Features, 6 Mandatory Security Requirements)  
**Provider:** Razorpay (official HMAC SHA-256 verification + raw-body webhooks) + separate server-authoritative Cash on Delivery (COD)

---

## 1. All Six Payment Options
| # | Payment Option | Status | Notes |
|---|---|---|---|
| 1 | UPI | Awaiting gateway credentials or approval | Supported through Razorpay Checkout once `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are configured (`D07`) |
| 2 | Debit Cards | Awaiting gateway credentials or approval | Provider-hosted Razorpay Checkout; zero card details ever stored in DB |
| 3 | Credit Cards | Awaiting gateway credentials or approval | Provider-hosted Razorpay Checkout; zero card details ever stored in DB |
| 4 | Net Banking | Awaiting gateway credentials or approval | Provider-hosted Razorpay Checkout |
| 5 | Wallets (gateway) | Awaiting gateway credentials or approval | Distinct from THE MEMENTO reward coin wallet |
| 6 | Cash on Delivery (COD) | **Implemented and verified** | Configurable ₹10–₹15 location-based surcharge (`MEMENTO_COD_SURCHARGE_BASE_MINOR`, `MEMENTO_COD_SURCHARGE_REMOTE_MINOR`, `MEMENTO_COD_LOCAL_PINCODE_PREFIXES`), stays `PENDING` until authorised `POST /api/v1/admin/orders/:id/record-cod-collection` |

---

## 2. All Ten Payment Features & Fixes Applied
| # | Feature | Route / Service | Status |
|---|---|---|---|
| 1 | Secure checkout | `checkout-page.tsx`, `POST /api/v1/checkout` | **Implemented and verified** |
| 2 | Server-side payment verification | `POST /api/v1/payment-intents/:ref/verify` (HMAC + remote payment fetch + amount/currency/captured checks) | **Awaiting gateway credentials (`D07`)** |
| 3 | Success / pending / failed / COD status pages | `payment-status-page.tsx` (+ **Refresh status** & CSRF-protected retry fixed!) | **Implemented and verified** |
| 4 | Transaction-safe order creation | `Serializable` tx, unique `orderNumber`, unique `idempotencyKey`, inventory holds | **Implemented and verified** |
| 5 | Payment receipts | Order detail receipt view backed by verified DB snapshot | **Implemented and verified** |
| 6 | Refund management | `POST /api/v1/admin/refunds` + `RefundsManager` (**bug fixed**: route path corrected from `/payments/:id/refunds` → `/refunds`!) | **Implemented and verified** *(Razorpay live dispatch `D07` pending)* |
| 7 | Transaction history | `GET /api/v1/admin/payments`, customer order detail payment list | **Implemented and verified** |
| 8 | Payment reconciliation | `GET /api/v1/admin/payments/reconciliation` (paid orders, captured totals, refunds, unprocessed webhooks) | **Implemented and verified** |
| 9 | Webhook integration | `POST /api/v1/webhooks/razorpay` (raw body HMAC SHA-256 + `(provider, eventId)` deduplication + stale-overwrite guard) | **Implemented and verified** *(live secret `D07` pending)* |
| 10 | Failed payment recovery | `POST /api/v1/payment-intents/:ref/attempts` (reuses order, blocks duplicate confirmed orders, CSRF fixed) | **Implemented and verified** |

---

## 3. All Six Mandatory PRD Security Requirements
1. **Never store card details:** Verified — schema stores only provider order/payment IDs, method, status, minor amount, and currency.
2. **Verify payments on the backend:** Verified — `verifyRazorpayPaymentSignature` + `fetchRazorpayPayment` confirm `order_id`, `amount`, `currency`, and `captured` status.
3. **Verify webhook signatures:** Verified — `express.raw({ type: "application/json" })` + `timingSafeEqual` HMAC SHA-256.
4. **Prevent duplicate orders:** Verified — unique `idempotencyKey`, `providerPaymentId`, `(provider, eventId)`, and `Serializable` transactions.
5. **Maintain payment logs:** Verified — `PaymentIntent`, `Payment`, `Refund`, `ProviderEvent`, and append-only `AdminActivityLog`.
6. **Never award coins or confirm paid orders from frontend callbacks:** Verified — `awardPurchaseCoins` and `qualifyReferralForOrder` execute only inside `settleIntentPaid()` or audited `record-cod-collection`!

---

## 4. Remaining Dependencies
- **Razorpay test/live keys (`D07`):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` required to run live gateway-hosted UPI/card/netbanking/wallet payments and refunds.
- **Email/WhatsApp dispatch (`D13`):** Payment confirmation and refund notifications stay queued honestly until provider credentials are supplied.
- **Photography booking online payments:** Share the same Razorpay architecture pending `D07`.
