# Phase 10 | Offers, Coupons, Referrals, Loyalty and Marketing

Completion report for Phase 10 of THE MEMENTO. Extends the promotional, checkout, referral and reward foundations with full offer scoping, coin-stacking rules, promotion reversal on cancellation/refund, referrals with anti-abuse constraints, configurable loyalty tiers/milestones, data-backed merchandising highlights and marketing administration APIs.

## Delivered features

### Offers & promotional engine
- **Database & migration** (`20261225001000_offers_referrals_loyalty_marketing`):
  - Added enums `CampaignKind`, `LoyaltyTier`, `ReferralStatus`.
  - Extended `Offer` with `kind`, `perUserLimit`, `allowCoinStacking`, `isFlashSale`, `bannerHeadline`, `priority`, `productIds`, `categoryIds` and `customerIds`.
  - Extended `User` with `referralCode` (unique), `birthDate`, `anniversaryDate`, `loyaltyTier`.
  - Extended `Order` with immutable `promotionSnapshot`.
  - Added `ReferralRecord` (with PostgreSQL `CHECK ("referrer_id" <> "referred_user_id")` preventing self-referral even at DB level), `LoyaltyConfig` (singleton `"default"`, flagged `isFixtureDefault: true`) and `LoyaltyMilestoneEvent` (unique `[userId, kind, year]`).
- **Enhanced `evaluateCoupon`** (`apps/api/src/modules/commerce/pricing.ts`):
  - Supports percentage, flat, first-order, festival, flash-sale, seasonal, product-specific, category-specific and customer-specific offers.
  - Enforces minimum cart value, maximum discount cap, active dates, global `usageLimit`, per-customer `perUserLimit` (excluding `REVERSED` redemptions) and eligible-line-item subtotals.
  - Returns `allowCoinStacking`, `offerKind`, `offerTitle` and `eligibleSubtotalMinor`.
- **Checkout & reversal integration**:
  - `cart-checkout-router.ts` passes product/category line-item context into `evaluateCoupon`, enforces `allowCoinStacking` (`422 COIN_STACKING_BLOCKED` when disallowed with coins), records immutable `promotionSnapshot` on `Order`, and qualifies referrals on verified `settleIntentPaid`.
  - Customer cancellations, staff cancellations and full refunds idempotently mark `PromotionRedemption` as `REVERSED` and decrement `Offer.usedCount`.

### Customer interface
- `/offers` (`apps/web/src/features/marketing/offers-page.tsx`):
  - Flash-sale banner and active/upcoming offer cards with **server-synced countdown timers** (calibrated using `serverTime` from `GET /api/v1/offers`).
  - Coupon copy buttons, stacking disclosures, usage remaining and eligibility hints.
  - Real data-backed merchandising sections from `GET /api/v1/marketing/highlights`: Featured collections, Trending & best sellers (derived strictly from actual non-cancelled `OrderItem` quantities — zero fabricated popularity), New arrivals, and personalised Recommendations based on `RecentlyViewed` categories.
- Homepage (`LiveHomePage` in `apps/web/src/app/app.tsx`) now displays live active offers from `GET /api/v1/offers`.
- `/account/referrals` (`apps/web/src/features/marketing/referrals-loyalty-page.tsx`):
  - Membership tier & verified spend readout, configurable threshold notes (`isFixtureDefault`), birth/anniversary date management, annual milestone reward claim buttons, unique referral code & share link, apply-code form and referral history table.

### Referrals, loyalty & abandoned-cart eligibility
- `apps/api/src/modules/marketing/service.ts` & `router.ts`:
  - Unique lazy-generated referral codes, strict self-referral & duplicate-referral blocking, new-customer-only application, automatic qualification on verified paid orders (credits coins only when `RewardConfig.referralEnabled` is true).
  - Loyalty tiers (`IVORY`, `BRONZE`, `GOLD`, `HEIRLOOM`) computed from actual `PAID` order spend; birthday/anniversary rewards credited via atomic `CoinTransaction` once per calendar year.
  - Abandoned-cart reminder eligibility endpoint filters strictly to users with `marketingOptIn` or `whatsappOptIn` consent.

### Marketing administration APIs
- `apps/api/src/modules/marketing/management-router.ts` (mounted under `/api/v1/admin`):
  - Added `marketing.manage` permission to `ADMIN_PERMISSIONS`.
  - `GET / POST / PATCH /offers` (create, edit, activate, deactivate, schedule offers & nested coupons) with append-only `AdminActivityLog`.
  - `GET /loyalty/config`, `PUT /loyalty/config` (restricted to `settings.restricted` — Super Admin only) with audit logging.
  - `GET /referrals` and consent-filtered `GET /marketing/abandoned-carts`.

## Verification

- `npm run db:generate`, `npm run typecheck`, `npm run lint`, and `npm run build`: **passed** (exit `0`).
- Migration `20261225001000_offers_referrals_loyalty_marketing`: applied cleanly on local PostgreSQL (`127.0.0.1:55483`) and on fresh isolated schemas alongside all 9 prior migrations.
- `npm run test:phase10` (`scripts/verify-phase10.mjs`): **passed** (exit `0`):
  - Customer-specific visibility & authorization (`VIPONLY` hidden from anonymous/unauthorized user, rejected on quote).
  - Expired coupon rejected; `FLASH15` blocks coin stacking (`422 COIN_STACKING_BLOCKED`).
  - Concurrent single-use coupon race (`Promise.all` across 2 users, `usageLimit: 1`): exactly 1 checkout succeeded; cancelling the winning order reversed `PromotionRedemption` and decremented `usedCount` back to `0`.
  - Referrals: self-referral rejected (`422`), valid apply (`201`), duplicate apply rejected (`409`).
  - Loyalty: birthday date saved, claimed (`+50` coins), duplicate same-year claim rejected (`409`).
  - Real `/marketing/highlights` & consent-filtered `/admin/marketing/abandoned-carts`; `>= 5` offer audit log rows recorded.
  - Playwright + axe WCAG 2 A/AA passed with zero overflow, zero violations and zero page errors across all 8 mandatory viewports (`360, 390, 430, 768, 1024, 1366, 1440, 1600 px`) on `/offers`, `/account/referrals` and `/`.
- Visual screenshot inspection (`artifacts/phase-10/` at `390 px` and `1440 px`) completed; fixed `.eyebrow` inline-flex alignment so icons sit neatly beside uppercase eyebrow labels (`marketing.css`).

## Open dependencies & limitations

- **Approved commercial rules**: loyalty tier thresholds, birthday/anniversary coin amounts, abandoned-cart reminder delay and production offer calendars remain configurable development defaults (`isFixtureDefault: true`) pending B2World sign-off.
- **Referrals toggle**: `RewardConfig.referralEnabled` defaults to `false` until approved by B2World (referrals are tracked as `QUALIFIED` until enabled).
- **Outbound reminders**: abandoned-cart email/WhatsApp sending awaits provider credentials (`D13`).
- **Production deployment**: not executed; awaits approval.
