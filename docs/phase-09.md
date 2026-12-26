# Phase 09 | Reward Coins, Watch & Earn and Play & Earn

Completion report for Phase 09 of THE MEMENTO. Adds a transaction-based coin ledger, Watch & Earn with server-verified playback duration, all five free-to-play PRD games, checkout coin redemption with order/refund reversal, approved-review earning hooks and restricted administrative controls.

## Delivered features

### Transaction-based coin wallet & ledger
- **Database & migration** (`20261225000900_rewards_coins_games`):
  - Added enums `CoinTxType`, `CoinTxDirection`, `GameType`, `GameSessionStatus`.
  - Added `RewardConfig` (singleton `"default"`, flagged `isFixtureDefault: true` so configurable dev defaults are never confused with approved production rates).
  - Added `CoinWallet` (`CHECK ("balance" >= 0)`, `CHECK ("totalEarned" >= 0)`, `CHECK ("totalRedeemed" >= 0)`, `CHECK ("totalExpired" >= 0)`).
  - Added append-only `CoinTransaction` (`CHECK ("amount" > 0)`, `CHECK ("balance_after" >= 0)`, unique `idempotencyKey`).
  - Added `VideoCampaign`, `VideoWatchSession` (unique `playbackToken` and `claimKey`) and `GameSession` (unique `idempotencyKey`).
  - Extended `Order` with `coinsApplied`.
- **Ledger engine** (`apps/api/src/modules/rewards/ledger.ts`):
  - Every balance change runs inside a `Serializable` PostgreSQL transaction and records a corresponding `CoinTransaction` row.
  - Idempotency keys prevent duplicate credits, duplicate debits, duplicate order reversals and duplicate reward claims.
  - `expireDueCoins` expires overdue credits idempotently and caps debits so balances never go negative.
  - `computeCoinRedemption` enforces minimum redemption, maximum coins per order, percentage order cap and live available balance after expiry.
  - `awardPurchaseCoins` runs inside `settleIntentPaid` only after server-side payment verification.
  - `awardReviewCoins` runs when Admin approves signed-in customer feedback or product reviews.

### Watch & Earn
- API endpoints in `apps/api/src/modules/rewards/router.ts`:
  - `POST /api/v1/rewards/videos/:id/start` checks daily global and per-campaign caps.
  - `POST /api/v1/rewards/videos/sessions/:sessionId/progress` caps reported `deltaSeconds` strictly to elapsed wall-clock time since `startedAt` (+2s tolerance).
  - `POST /api/v1/rewards/videos/sessions/:sessionId/claim` requires verified elapsed duration and `watchedSeconds >= duration * minWatchRatioBps / 10000`. Opening a video alone never awards coins.

### Play & Earn (5 PRD games)
- Server-authoritative challenge generation and scoring in `apps/api/src/modules/rewards/games.ts`:
  1. **Spin the Wheel** (server picks slice using `crypto.randomInt`)
  2. **Scratch Card** (server fixes prize tier when session starts)
  3. **Daily Check-in** (1 per UTC day)
  4. **Memory Matching** (4-pair deck; validates completion count on server)
  5. **Quiz Challenge** (answers kept server-side in `challengeData` and scored strictly on backend)
- Completion endpoint uses strict Zod validation rejecting client-submitted reward amounts or scores.

### Checkout, cancellation & refund integration
- `apps/api/src/modules/commerce/cart-checkout-router.ts`:
  - `/checkout/options` now reports `coinsIntegrationReady: true`.
  - `/cart/quote` returns `availableCoins`, `coinsApplied`, `coinDiscountMinor` and `rewardsAvailable: true`.
  - `/checkout` atomically reserves/deducts coins (`RESERVE_ORDER`) inside the `Serializable` order transaction.
  - `/orders/:id/cancel` idempotently reverses applied coins (`REVERSE_ORDER`).
- `apps/api/src/modules/commerce/management-router.ts`:
  - Staff cancellations and full refunds idempotently reverse applied coins (`REVERSE_ORDER`).

### Administrative controls
- `apps/api/src/modules/rewards/management-router.ts` (mounted under `/api/v1/admin`):
  - Added `rewards.manage` permission to `ADMIN_PERMISSIONS`.
  - System-level reward economics (`PUT /rewards/config`: exchange rate, expiry, earn rates, referral toggle, limits, active games) require `settings.restricted` (Super Admin only).
  - Video campaign CRUD (`GET / POST / PATCH /rewards/videos`) and wallet lookup/adjustment (`GET /rewards/wallets/:userId`, `POST /rewards/wallets/:userId/adjust` requiring `reason` + `idempotencyKey`) record append-only `AdminActivityLog` entries.

### Frontend UI
- `apps/web/src/features/rewards/rewards-overview-page.tsx` (`/rewards`)
- `apps/web/src/features/rewards/my-coins-page.tsx` (`/account/coins` — replaces Phase 03 pending placeholder)
- `apps/web/src/features/rewards/watch-earn-page.tsx` (`/rewards/watch`)
- `apps/web/src/features/rewards/games-page.tsx` (`/rewards/games`)
- `apps/web/src/styles/rewards.css`
- Updated `apps/web/src/features/commerce/checkout-page.tsx` with **Apply Reward Coins** form and coin discount summary line.

## Verification

- `npm run db:generate`, `npm run typecheck`, `npm run lint`, and `npm run build`: **passed** (exit `0`).
- Migration `20261225000900_rewards_coins_games`: applied cleanly to local PostgreSQL (`127.0.0.1:55483`) and on fresh isolated schemas alongside all 8 prior migrations.
- `npm run test:phase09` (`scripts/verify-phase09.mjs`): **passed** (exit `0`):
  - RBAC enforcement (`403` for Customer; `403` for regular Admin on restricted `PUT /admin/rewards/config`; `200` for Super Admin).
  - Manual credit/debit idempotency, negative-balance prevention (`409`), automatic coin expiry (`EXPIRE` debit row).
  - Watch & Earn anti-cheat (immediate claim rejected `422`, verified elapsed completion credits once, replay/restart rejected `409`).
  - All 5 games tested (tampered `{ rewardCoins: 99999 }` rejected `400`, incomplete memory match rejected `422`, server-scored quiz = `100%` / `35` coins, duplicates rejected `409`).
  - Concurrent wallet debit race (`Promise.all`): exactly 1 succeeded; balance never negative.
  - Checkout coin redemption (`RESERVE_ORDER`) and cancellation reversal (`REVERSE_ORDER`) balanced exactly.
  - Approved feedback reward credited once; `>= 5` rewards `AdminActivityLog` rows recorded.
  - Playwright + axe WCAG 2 A/AA passed with zero violations, zero page errors and zero overflow across all 8 mandatory viewports (`360, 390, 430, 768, 1024, 1366, 1440, 1600 px`) on `/rewards`, `/account/coins`, `/rewards/watch`, `/rewards/games` and `/checkout`.
- Fixed issues caught during verification & screenshot review:
  - Fixed `rewards-config` `AdminActivityLog.entityId` to use valid singleton UUID `00000000-0000-0000-0000-000000000009`.
  - Added keyboard-focusable region attributes (`tabIndex={0}`, `role="region"`, `aria-label`) to `.table-scroll` on `/account/coins` to resolve axe `scrollable-region-focusable` at `360 px`.
  - Balanced `.rewards-games-grid` (3+2 layout on `1440 px`) and aligned card CTA buttons along the bottom edge.

## Open dependencies & limitations

- **Approved coin economics**: current conversion rate (`1 coin = ₹1`), earn rates, caps and expiry window (`180 days`) are configurable development defaults (`isFixtureDefault: true`) pending B2World sign-off.
- **Studio video assets**: real hosted Watch & Earn video files/streams await approved media assets (CSP allows `media-src 'self'`).
- **Referral redemption trigger**: `referralEnabled` defaults to `false` until the referral invite workflow is enabled by B2World.
- **Payment gateway**: automated `awardPurchaseCoins` is wired into verified Razorpay settlement (`settleIntentPaid`); live/sandbox Razorpay credentials remain pending.
- **Production deployment**: not executed; awaits approval.
