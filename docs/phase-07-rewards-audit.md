# THE MEMENTO — Section 7 Compliance Audit (Reward Coins, Watch & Earn & Play & Earn)

**Date:** 2026-12-28  
**PRD Source:** Section 7 — Reward Coins System (Watch, Play & Earn)  
**Architecture:** React + TypeScript + Vite (`apps/web`), Express.js + Node.js (`apps/api`), PostgreSQL + Prisma ORM

> [!IMPORTANT]
> Per `AGENTS.md` and PRD §10, system-level coin economics (`PUT /api/v1/admin/rewards/config` — exchange rate, redemption caps, expiry window, daily limits, referral toggle, active games) remain restricted to `SUPER_ADMIN` (`settings.restricted`). The latest client meeting request for identical Admin and Super Admin business-operation permissions conflicts with the original PRD's restricted financial configuration controls; this remains documented and unchanged pending B2World sign-off.

---

## 1. Reward Centre & All Seven Coin-Earning Methods

| # | Requirement | Status | Frontend Component | Backend Endpoint / Service | Database | Role / Permission | Verification |
|---|---|---|---|---|---|---|---|
| R0 | Reward Centre overview | Implemented and verified | `apps/web/src/features/rewards/rewards-overview-page.tsx` | `GET /api/v1/rewards/overview`, `GET /api/v1/me/coins`, `GET /api/v1/me/rewards/status` | `RewardConfig`, `CoinWallet`, `VideoCampaign`, `VideoWatchSession`, `GameSession` | Public overview; Auth for wallet/status | `test:phase09` + 8 viewports |
| M1 | Watch promotional / eligible videos | Implemented and verified | `watch-earn-page.tsx` | `POST /rewards/videos/:id/start`, `/progress`, `/claim` | `VideoCampaign`, `VideoWatchSession`, `CoinTransaction` | Authenticated Customer | `test:phase09` |
| M2 | Play available games | Implemented and verified | `games-page.tsx` | `POST /rewards/games/:gameType/start`, `/complete` | `GameSession`, `CoinTransaction` | Authenticated Customer | `test:phase09` |
| M3 | Eligible purchases (+ reversal on cancel/refund) | Implemented and verified | `checkout-page.tsx` | `awardPurchaseCoins`, `reverseOrderCoins` (`cart-checkout-router.ts`, `management-router.ts`) | `Order`, `CoinTransaction` (`order-earn:*`, `order-earn-reverse:*`) | Server-verified `PAID` only | `test:phase09` / `test:phase05` |
| M4 | Approved feedback or reviews | Implemented and verified | `review-form.tsx` / Admin moderation | `awardReviewCoins` (`community/router.ts`) | `Feedback`, `ProductReview`, `CoinTransaction` (`review-earn:*`) | `feedback.moderate` | `test:phase09` |
| M5 | Promotional reward campaigns | Implemented and verified | `rewards-overview-page.tsx` | `CoinTxType.EARN_CAMPAIGN` + ledger/campaign controls | `CoinTransaction`, `Offer` | `rewards.manage` | Schema & ledger verified |
| M6 | Admin-issued manual rewards | Implemented and verified | `admin-modules.tsx` (`CoinsManager`) | `POST /api/v1/admin/rewards/wallets/:userId/adjust` | `CoinWallet`, `CoinTransaction`, `AdminActivityLog` | `rewards.manage` | `test:phase09` |
| M7 | Referral rewards (when enabled) | Implemented and verified | `offers-page.tsx` / `rewards-overview-page.tsx` | `qualifyReferralForOrder` (`marketing/service.ts`) | `ReferralRecord`, `CoinTransaction` (`referral-reward:*`) | Config-gated (`referralEnabled`) | `test:phase10` |

## 2. All Seven Watch & Earn Requirements

| # | Requirement | Status | Implementation Notes |
|---|---|---|---|
| W1 | Display eligible videos | Implemented and verified | Active database-backed `VideoCampaign` list on `/rewards/watch` with duration, reward, daily cap & completion badge. |
| W2 | Show reward value before watching | Implemented and verified | Displays `+{rewardCoins} coins` and `minWatchRatioBps` threshold on every card before playback begins. |
| W3 | Track video completion | Implemented and verified | Authenticated `VideoWatchSession` with unique `playbackToken`, wall-clock capped `/progress` heartbeats, and visibility pause (`document.visibilityState === "hidden"`). |
| W4 | Award only after verified completion | Implemented and verified | `/claim` rejects incomplete duration (`422 VIDEO_INCOMPLETE`) and verifies real elapsed wall-clock seconds (`>= requiredSeconds - 2`). Real media playback pending uploaded production `.mp4` assets (`watch-video-fallback` clearly states when a sample file is absent). |
| W5 | Maintain reward history | Implemented and verified | `GET /api/v1/me/rewards/history` displayed on both `/rewards/watch` and `/account/coins`. |
| W6 | Apply daily earning limits | Implemented and verified | Enforces both global `dailyVideoLimit` and per-campaign `dailyCapPerUser`; live usage shown from `GET /me/rewards/status`. |
| W7 | Prevent repeated / fraudulent claims | Implemented and verified | Unique `playbackToken` validation (`403 INVALID_PLAYBACK_TOKEN`), unique `claimKey` (`video-claim:<id>`), `Serializable` transaction, duplicate `409` rejection. |

## 3. All Five Play & Earn Games & Six Game Requirements

| Game | Status | Interactive UI | Server Validation |
|---|---|---|---|
| Spin the Wheel | Implemented and verified | SVG wheel in THE MEMENTO palette rotating to exact server `sliceIndex` (`prefers-reduced-motion` aware) | `randomInt` server-chosen slice; strict Zod rejects tampered `rewardCoins` (`400`) |
| Scratch Card | Implemented and verified | Pointer/touch `<canvas>` scratch-off + keyboard reveal fallback | Prize fixed server-side on `/start`; revealed on `/complete` |
| Daily Check-in | Implemented and verified | Real 7-day UTC history strip & streak counter (`GET /me/rewards/status`) | One per UTC calendar day enforced in `Serializable` tx |
| Memory Matching | Implemented and verified | Touch/keyboard card grid with `aria-pressed`, moves & pairs counter | Rejects incomplete matches (`422`) |
| Quiz Challenge | Implemented and verified | Multiple-choice DB-free/server-hidden answer bank with progress & score readout | Answer key never sent to client; scored strictly on server |

All 6 game requirements verified:
1. Available rewards displayed before play.
2. Configurable daily play limits (global + per game).
3. Every reward creates an immutable `CoinTransaction`.
4. Duplicate claims blocked (`409 GAME_ALREADY_CLAIMED` / `409 GAME_ALREADY_PLAYED`).
5. Backend validation including 30-minute session TTL (`410 GAME_SESSION_EXPIRED`).
6. Admin/Super Admin enable/disable toggle enforced both on `/start` and mid-flight on `/complete` (`403 GAME_DISABLED`).

## 4. Wallet, Ledger, FEFO Expiry & Checkout Integration

| Requirement | Status | Implementation Location | Notes |
|---|---|---|---|
| 7 Wallet displays (balance, earned, redeemed, expired, history, source, IST timestamp) | Implemented and verified | `my-coins-page.tsx`, `GET /api/v1/me/coins` | Includes type/direction filters and server pagination |
| Append-only transaction-based ledger | Implemented and verified | `apps/api/src/modules/rewards/ledger.ts` | `applyCoinTransaction` runs inside `Serializable` tx with unique `idempotencyKey` |
| FEFO coin expiration | Implemented and verified | `expireDueCoins` in `ledger.ts` | Allocates net non-expiry spend against earliest-expiring credits first so spent old credits never expire newer coins |
| Configurable coin redemption | Implemented and verified | `computeCoinRedemption` in `ledger.ts`, `checkout-page.tsx` | Supports `coinValueMinor`, `minRedeemCoins`, `maxCoinsPerOrder`, `maxOrderDiscountBps`, coupon stacking toggle; stores rate snapshot in `RESERVE_ORDER` metadata |
| Cancellation & refund reversals | Implemented and verified | `reverseOrderCoins` in `ledger.ts` | Restores redeemed coins AND claws back already-earned purchase coins (capped safely to wallet balance) |
| Razorpay webhook failure handling | Implemented but awaiting verification | `commerce/webhook-router.ts` | Retryable `FAILED` payments keep order coins held until retry or cancellation; live Razorpay credentials pending (`D07`) |

## 5. All Ten Administrative Coin Controls

| Control | Status | Implementation | Permission |
|---|---|---|---|
| 1. Configure activity coin values | Implemented and verified | `PUT /admin/rewards/config` + `CoinsManager` | `settings.restricted` (`SUPER_ADMIN`) |
| 2. Set daily earning limits | Implemented and verified | `dailyVideoLimit`, `dailyGameLimit` in `CoinsManager` | `settings.restricted` (`SUPER_ADMIN`) |
| 3. Configure redemption value | Implemented and verified | `coinValueMinor` in `CoinsManager` (RBAC conflict documented above) | `settings.restricted` (`SUPER_ADMIN`) |
| 4. Set minimum redemption coins | Implemented and verified | `minRedeemCoins` in `CoinsManager` | `settings.restricted` (`SUPER_ADMIN`) |
| 5. Set maximum coins per order | Implemented and verified | `maxCoinsPerOrder` + `maxOrderDiscountBps` | `settings.restricted` (`SUPER_ADMIN`) |
| 6. Set coin expiry | Implemented and verified | `coinExpiryDays` in `CoinsManager` | `settings.restricted` (`SUPER_ADMIN`) |
| 7. Manual credit / debit with reason | Implemented and verified | `POST /admin/rewards/wallets/:userId/adjust` | `rewards.manage` |
| 8. View individual customer wallets | Implemented and verified | `GET /admin/rewards/wallets`, `GET /admin/rewards/wallets/:userId` | `rewards.manage` |
| 9. Coin transaction & liability reports (+ CSV) | Implemented and verified | `GET /admin/rewards/report?format=json|csv` | `rewards.manage` |
| 10. Enable / disable reward activities | Implemented and verified | `VideosManager` (`PATCH /admin/rewards/videos/:id`), `GamesManager` (`activeGames`), `referralEnabled` | `rewards.manage` / `settings.restricted` |

## 6. Pending External Dependencies & Known Limitations
- **Production video files & provider-level verification:** Sample campaign URLs point to placeholder paths until B2World uploads approved `.mp4` videos to S3/R2 storage (UI honestly reports missing media rather than faking playback).
- **Live Razorpay settlement (`D07`):** Checkout/webhook coin award & reversal logic is tested on COD/mocked flows; live Razorpay sandbox/production keys remain pending.
- **Database-backed Quiz question bank:** Current 3-question studio quiz is served from server memory (`apps/api/src/modules/rewards/games.ts`, answer key never exposed to client). Full Admin CRUD for quiz questions is noted as a future enhancement.
- **Scheduled background expiry sweep:** Expiry currently executes lazily and idempotently on every `/me/coins`, `/admin/rewards/wallets/:userId`, and `/cart/quote` call (never allows redeeming expired coins). A periodic cron sweep can be added when background worker hosting is provisioned.
- **RBAC conflict sign-off:** Waiting on B2World confirmation regarding `settings.restricted` (`SUPER_ADMIN` only vs. shared `ADMIN` access).
- **Development defaults:** `isFixtureDefault: true` rates (`1 coin = ₹1`, `min 10`, `max 500`, `180 days`, `2% purchase earn`) are configurable development defaults, not final B2World-approved production rates.
