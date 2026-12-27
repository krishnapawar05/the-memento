# THE MEMENTO — PRD Section 14 Database Compliance Matrix

**Date:** 2026-12-28  
**PRD Source:** Section 14 — Database Design (39 Mandatory Logical Entities + Supporting Tables)  
**Actual Total Models:** **75 Prisma models** across **12 versioned PostgreSQL migrations**  
**Schema Status:** `Database schema is up to date!` · `prisma validate` PASS

> **Why 75 physical models for 39 logical PRD entities?**  
> Additional supporting tables implement normalised RBAC junctions (`UserRole`, `RolePermission`), auth lifecycle (`Session`, `AuthToken`), inventory reservation & order history (`InventoryReservation`, `OrderStatusEvent`, `PaymentIntent`, `ProviderEvent`), booking resource locks & enquiries (`BookingResource`, `BookingAllocation`, `BookingPayment`, `BookingEnquiry`), private gallery grants & share links (`GalleryGrant`, `GalleryShareLink`, `GalleryFavourite`), loyalty/CMS/notifications (`LoyaltyConfig`, `LoyaltyMilestoneEvent`, `SiteBanner`, `SiteContentBlock`, `NotificationDelivery`, `NewsletterSubscription`), and wishlist/recently-viewed/customisation records. No duplicate tables were introduced.

---

## Mandatory 39-Entity Traceability Matrix

| # | PRD Entity | Prisma Model(s) | Key Integrity / Constraints | Backend Module | Frontend Module | Migration | Status |
|---|---|---|---|---|---|---|---|
| 1 | Users | `User` | Unique normalised `email`, CHECK `email = lower(btrim(email))` | `auth`, `account` | `auth-pages`, `account-pages` | `20261225000300` | **Implemented and Verified** |
| 2 | Roles | `Role`, `UserRole` | Unique `code` (`CUSTOMER`, `ADMIN`, `SUPER_ADMIN`) | `access`, `auth` | `super-admin-page` | `20261225000300` | **Implemented and Verified** |
| 3 | Permissions | `Permission`, `RolePermission` | Unique `code`, composite PK `(roleId, permissionId)` | `access` | `super-admin-page` | `20261225000300` | **Implemented and Verified** |
| 4 | Admin Activity Logs | `AdminActivityLog` | Append-only PG trigger `admin_activity_append_only` (`55000`) | `audit`, all admin routers | `super-admin-page` | `20261225000100` | **Implemented and Verified** |
| 5 | Customer Addresses | `CustomerAddress` | `country ~ '^[A-Z]{2}$'`, owner-scoped | `account` | `account-pages`, `checkout-page` | `20261225000300` | **Implemented and Verified** |
| 6 | Products | `Product` | Unique `slug`, publication status enum, SEO fields | `catalogue` | `shop-page`, `product-detail-page`, `admin-modules` | `20261225000400` | **Implemented and Verified** |
| 7 | Categories | `ProductCategory` | Unique `slug`, `parentId` hierarchy | `catalogue` | `shop-page`, `header`, `admin-modules` | `20261225000400` | **Implemented and Verified** |
| 8 | Product Variants | `ProductVariant` | Unique `sku`, `priceMinor >= 0`, `discountedPriceMinor <= priceMinor` | `catalogue` | `product-detail-page`, `admin-modules` | `20261225000400` | **Implemented and Verified** |
| 9 | Product Images | `ProductImage` | FK to `Product` & `MediaAsset`, `position` | `catalogue` | `product-detail-page`, `shop-page` | `20261225000400` | **Implemented and Verified** *(S3 storage pending)* |
| 10 | Inventory | `Inventory`, `InventoryReservation` | CHECK `onHand >= 0`, `reserved >= 0`, `reserved <= onHand`, `version >= 1` | `catalogue`, `commerce` | `product-detail-page`, `cart-page`, `checkout-page` | `20261225000400` / `0500` | **Implemented and Verified** |
| 11 | Carts | `Cart`, `CartItem` | CHECK `quantity BETWEEN 1 AND 50`, owner-scoped | `commerce` | `cart-page`, `checkout-page` | `20261225000500` | **Implemented and Verified** |
| 12 | Orders | `Order`, `OrderStatusEvent` | Unique `orderNumber`, total integrity CHECK, address/promo snapshots | `commerce` | `orders-pages`, `admin-modules` | `20261225000500` | **Implemented and Verified** |
| 13 | Order Items | `OrderItem` | CHECK `lineSubtotalMinor = unitPriceMinor * quantity`, immutable snapshots | `commerce` | `orders-pages`, `admin-modules` | `20261225000500` | **Implemented and Verified** |
| 14 | Payments | `Payment`, `PaymentIntent`, `ProviderEvent` | Unique `providerPaymentId`, `(provider, eventId)` webhook dedupe, `amountMinor >= 0` | `commerce` | `payment-status-page`, `admin-modules` | `20261225000500` | **Awaiting External Configuration** *(Razorpay `D07`; COD verified)* |
| 15 | Refunds | `Refund` | Unique `requestKey`, `amountMinor > 0`, refundable cap in `Serializable` tx | `commerce` | `admin-modules` | `20261225000500` | **Awaiting External Configuration** *(Razorpay `D07`; ledger reversal verified)* |
| 16 | Coupons | `Coupon`, `PromotionRedemption` | Unique normalised `code = upper(btrim(code))`, per-user & global limits | `marketing`, `commerce` | `offers-page`, `checkout-page`, `admin-modules` | `20261225000500` / `1000` | **Implemented and Verified** |
| 17 | Offers | `Offer` | CHECK `endsAt > startsAt`, `value > 0`, `usedCount >= 0` | `marketing` | `offers-page`, `admin-modules` | `20261225000500` / `1000` | **Implemented and Verified** |
| 18 | Photography Services | `PhotographyService` | Unique `slug`, publication status | `photography` | `services.tsx`, `admin-modules` | `20261225000100` | **Implemented and Verified** |
| 19 | Service Packages | `ServicePackage`, `ServiceAddOn` | `amountMinor >= 0`, `durationMinutes > 0`, snapshot on booking | `photography`, `bookings` | `services.tsx`, `booking-page` | `20261225000100` | **Implemented and Verified** |
| 20 | Bookings | `Booking`, `BookingPayment`, `BookingEnquiry` | Unique `bookingNumber`, slot regex & `endTime > startTime`, `advanceDueMinor <= totalMinor` | `bookings` | `booking-page`, `my-bookings-pages`, `admin-modules` | `20261225000600` | **Implemented and Verified** *(online gateway `D07` pending)* |
| 21 | Availability | `BookingResource`, `BookingAvailability`, `BookingAllocation` | Unique `(resourceId, slotDate, startTime)`, `Serializable` conflict lock | `bookings` | `booking-page`, `admin-modules` | `20261225000600` | **Implemented and Verified** |
| 22 | Portfolio Projects | `PortfolioProject` | Unique `slug`, publication status | `photography` | `portfolio.tsx` | `20261225000100` | **Implemented and Verified** |
| 23 | Gallery Albums | `GalleryAlbum`, `GalleryGrant`, `GalleryShareLink` | Visibility control, SHA-256 hex `tokenDigest`, revocable & expiring | `photography`, `community` | `gallery.tsx`, `my-gallery-pages`, `admin-modules` | `20261225000100` / `0800` | **Implemented and Verified** |
| 24 | Gallery Images | `GalleryImage`, `GalleryFavourite`, `GalleryVideo` | Ordered media references, owner-checked downloads | `photography`, `community` | `gallery.tsx`, `my-gallery-pages` | `20261225000100` / `0800` | **Implemented and Verified** *(S3 storage pending)* |
| 25 | Customer Uploads | `CustomerUpload` | CHECK `sizeBytes > 0`, `widthPx/heightPx > 0`, SHA-256 `sha256` regex, owner-scoped | `catalogue`, `studio` | `customise-page`, `studio-page` | `20261225000400` | **Implemented and Verified** *(S3 storage pending)* |
| 26 | AI Generation Requests | `AiGenerationRequest`, `AiStudioConfig` | Usage limits CHECK, prompt safety, status tracking | `studio` | `studio-page`, `admin-modules` | `20261225000700` | **Implemented and Verified** *(live OpenAI `D10` pending; local `sharp` verified)* |
| 27 | Generated Designs | `GeneratedDesign` | CHECK `sizeBytes/widthPx/heightPx > 0`, print check status | `studio` | `studio-page`, `cart-page` | `20261225000700` | **Implemented and Verified** |
| 28 | Reviews | `ProductReview`, `ServiceReview` | CHECK `rating BETWEEN 1 AND 5`, moderation workflow, approved-only public | `catalogue`, `photography`, `community` | `product-detail-page`, `services.tsx`, `review-form` | `20261225000100` / `0400` | **Implemented and Verified** |
| 29 | Feedback | `Feedback` | CHECK `rating IS NULL OR BETWEEN 1 AND 5`, approved testimonials + coin reward | `community`, `rewards` | `feedback-page`, `home-page` | `20261225000800` | **Implemented and Verified** |
| 30 | Coin Wallets | `CoinWallet` | Unique `userId`, CHECK `balance/totalEarned/totalRedeemed/totalExpired >= 0` | `rewards` | `my-coins-page`, `rewards-overview-page`, `admin-modules` | `20261225000900` | **Implemented and Verified** |
| 31 | Coin Transactions | `CoinTransaction` | Unique `idempotencyKey`, CHECK `amount > 0`, `balance_after >= 0`, FEFO expiry | `rewards` | `my-coins-page`, `admin-modules` | `20261225000900` | **Implemented and Verified** *(only `expiredProcessed` updates; history preserved in service layer)* |
| 32 | Reward Activities | `RewardConfig` | Singleton economics, daily caps, expiry, `activeGames` JSON | `rewards` | `rewards-overview-page`, `admin-modules` | `20261225000900` | **Implemented and Verified** |
| 33 | Video Campaigns | `VideoCampaign`, `VideoWatchSession` | Unique `slug`, `playbackToken`, `claimKey`, wall-clock duration check | `rewards` | `watch-earn-page`, `admin-modules` | `20261225000900` | **Implemented and Verified** *(production `.mp4` assets pending)* |
| 34 | Game Sessions | `GameSession` | Unique `idempotencyKey`, 30-min TTL, server-determined outcomes | `rewards` | `games-page`, `admin-modules` | `20261225000900` | **Implemented and Verified** |
| 35 | Referral Records | `ReferralRecord` | Unique `referredUserId`, `idempotencyKey`, CHECK `no_self_referral` | `marketing`, `rewards` | `referrals-loyalty-page` | `20261225001000` | **Implemented and Verified** |
| 36 | Notifications | `NotificationRecord`, `NotificationDelivery`, `NewsletterSubscription` | Unique `idempotencyKey`, consent gating (`SKIPPED_NO_CONSENT`), honest `PENDING_PROVIDER` | `notifications` | `admin-cms-modules`, `footer` | `20261225001100` / `1200` | **Partially Implemented** *(live Email/WhatsApp dispatch pending `D13`)* |
| 37 | Support Tickets | `SupportTicket`, `TicketMessage`, `ContactEnquiry` | Unique `ticketNumber`, owner-scoped conversations | `community` | `support-pages`, `admin-cms-modules` | `20261225000800` | **Implemented and Verified** |
| 38 | Audit Logs | `AuditLog` | Append-only PG trigger `audit_log_append_only` (`55000`), `outcome` CHECK | `audit`, `auth` | `super-admin-page` | `20261225000300` | **Implemented and Verified** |
| 39 | Website Settings | `WebsiteSetting`, `SiteBanner`, `SiteContentBlock`, `FaqItem` | Typed/validated operational settings, CMS publishing, audit history | `admin` | `site-settings`, `banner`, `policy-page`, `admin-cms-modules` | `20261225001100` | **Implemented and Verified** |

---

## Remaining Notes & Known Limitations
- **Append-only enforcement on `CoinTransaction`:** `AdminActivityLog` and `AuditLog` use strict PostgreSQL `BEFORE UPDATE OR DELETE` triggers. `CoinTransaction` preserves all financial history in application code (`expiredProcessed` is mutated when `expireDueCoins` settles an expired lot). A column-guard trigger allowing only `expiredProcessed` updates can be added in a future migration if required.
- **Separate `QuizQuestion` / `InventoryMovement` tables:** Quiz questions currently live in a server-only bank (`apps/api/src/modules/rewards/games.ts`), and stock movement history is inferred from `InventoryReservation`, `OrderStatusEvent`, and `AdminActivityLog`. Dedicated tables can be added cleanly as future additive migrations without altering existing models.
- **External providers:** S3 object storage (`@aws-sdk/client-s3`), live Razorpay (`D07`), OpenAI (`D10`), and Email/WhatsApp dispatch (`D13`) remain explicitly flagged pending credentials.
