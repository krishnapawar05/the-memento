# THE MEMENTO — Database Design & Entity Relationship Diagrams

**Date:** 2026-12-28  
**Database:** PostgreSQL (via Prisma ORM `^6.19.0`)  
**Schema Source of Truth:** [schema.prisma](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/prisma/schema.prisma) (**75 models**, **12 applied migrations**)  
**Full Field Reference:** [DATA_DICTIONARY.md](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/docs/DATA_DICTIONARY.md)

---

## 1. Core Architectural Conventions
- **Primary keys:** UUIDs (`@id @default(uuid()) @db.Uuid`) for business records; fixed singleton `"default"` keys for single-row configs (`RewardConfig`, `LoyaltyConfig`, `AiStudioConfig`).
- **Financial precision:** Integer minor currency units (`paise`, e.g., `129900` = ₹1,299.00) with explicit ISO 4217 `currency` (`^[A-Z]{3}$`). Zero floating-point types are used for prices, taxes, discounts, shipping, COD fees, payments, refunds, or coin values.
- **Timestamps & timezones:** All absolute timestamps use `DateTime @db.Timestamptz(3)` stored in UTC. UI displays business times in `Asia/Kolkata` (IST). Booking slot dates use validated ISO `YYYY-MM-DD` strings and `HH:MM` 24-hour intervals (`endTime > startTime`).
- **Append-only integrity:** PostgreSQL triggers (`admin_activity_append_only` and `audit_log_append_only`) reject `UPDATE` and `DELETE` on `AdminActivityLog` and `AuditLog` with SQLSTATE `55000`.
- **Historical snapshots:** Orders preserve `addressSnapshot`, `promotionSnapshot`, and `OrderItem` unit price/SKU/customisation snapshots; bookings preserve package snapshots; `RESERVE_ORDER` coin transactions record the exact `coinValueMinor` rate at checkout.

---

## 2. Entity Relationship Diagrams (Generated from Active Schema)

### 2.1 Identity, RBAC, Sessions & Audit
```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ UserRole : assigned
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : granted_by
  User ||--o{ Session : authenticates
  User ||--o{ AuthToken : verifies
  User ||--o{ CustomerAddress : saves
  User ||--o{ AdminActivityLog : performs
  User ||--o{ AuditLog : triggers
```

### 2.2 Catalogue, Inventory, Cart, Orders & Payments
```mermaid
erDiagram
  ProductCategory ||--o{ ProductCategory : parent_of
  ProductCategory ||--o{ Product : categorises
  Product ||--o{ ProductVariant : has_variants
  Product ||--o{ ProductImage : has_images
  ProductVariant ||--|| Inventory : tracks
  Product ||--o{ ProductReview : reviewed_by
  User ||--o{ WishlistItem : saves
  User ||--o{ CustomerUpload : owns
  User ||--o{ SavedCustomisation : saves
  User ||--o{ Cart : owns
  Cart ||--o{ CartItem : contains
  ProductVariant ||--o{ CartItem : references
  User ||--o{ Order : places
  Order ||--o{ OrderItem : snapshots
  OrderItem ||--o| InventoryReservation : holds
  Inventory ||--o{ InventoryReservation : reserves
  Order ||--o{ OrderStatusEvent : logs
  Order ||--o{ PaymentIntent : initiates
  PaymentIntent ||--o{ Payment : attempts
  Payment ||--o{ Refund : reverses
  Offer ||--o{ Coupon : issues
  Offer ||--o{ PromotionRedemption : tracks
```

### 2.3 Photography Services, Bookings, Galleries & AI Studio
```mermaid
erDiagram
  PhotographyService ||--o{ ServicePackage : offers
  PhotographyService ||--o{ ServiceAddOn : upsells
  PhotographyService ||--o{ ServiceReview : reviewed_by
  PhotographyService ||--o{ Booking : booked_for
  ServicePackage ||--o{ Booking : selected_by
  User ||--o{ Booking : places
  BookingResource ||--o{ BookingAvailability : schedules
  Booking ||--o{ BookingAllocation : locks
  BookingResource ||--o{ BookingAllocation : assigned_to
  Booking ||--o{ BookingPayment : settles
  GalleryAlbum ||--o{ GalleryImage : contains
  GalleryAlbum ||--o{ GalleryVideo : contains
  GalleryAlbum ||--o{ GalleryGrant : shares_with
  GalleryAlbum ||--o{ GalleryShareLink : exposes_via
  GalleryImage ||--o{ GalleryFavourite : liked_by
  User ||--o{ AiGenerationRequest : requests
  AiGenerationRequest ||--o{ GeneratedDesign : produces
```

### 2.4 Rewards, Engagement, Support & Governance
```mermaid
erDiagram
  User ||--|| CoinWallet : owns
  CoinWallet ||--o{ CoinTransaction : records
  VideoCampaign ||--o{ VideoWatchSession : tracks
  User ||--o{ VideoWatchSession : watches
  User ||--o{ GameSession : plays
  User ||--o{ ReferralRecord : refers
  User ||--o| ReferralRecord : referred_by
  User ||--o{ LoyaltyMilestoneEvent : earns
  User ||--o{ Feedback : submits
  User ||--o{ SupportTicket : opens
  SupportTicket ||--o{ TicketMessage : threads
  User ||--o{ NotificationRecord : receives
  User ||--o{ NotificationDelivery : queued_for
```

---

## 3. PostgreSQL Database-Level Constraints & Triggers
Verified across all 12 migrations (`apps/api/prisma/migrations/*/migration.sql`):
- **Append-only triggers:** `admin_activity_append_only` (`AdminActivityLog`), `audit_log_append_only` (`AuditLog`).
- **Financial & quantity checks:** `priceMinor >= 0`, `discountedPriceMinor <= priceMinor`, `onHand >= 0`, `reserved >= 0`, `reserved <= onHand`, `CartItem.quantity BETWEEN 1 AND 50`, `Order` total integrity CHECK, `OrderItem.lineSubtotalMinor = unitPriceMinor * quantity`, `Refund.amountMinor > 0`, `BookingPayment.amountMinor > 0`.
- **Rewards & referral integrity:** `CoinWallet.balance >= 0`, `totalEarned >= 0`, `totalRedeemed >= 0`, `totalExpired >= 0`, `CoinTransaction.amount > 0`, `balance_after >= 0`, `ReferralRecord_no_self_referral` (`referrer_id <> referred_user_id`).
- **Validation checks:** Normalised `email = lower(btrim(email))`, normalised coupon `code = upper(btrim(code))`, SHA-256 hex digest regex checks on `Session.tokenDigest`, `AuthToken.tokenDigest`, `GalleryShareLink.tokenDigest`, ratings `BETWEEN 1 AND 5`, `Offer.endsAt > Offer.startsAt`.
- **Concurrency safety:** Critical checkout, payment settlement, refund, booking slot locking, coupon redemption, coin wallet debit/expiry, and referral reward flows run inside `Prisma.TransactionIsolationLevel.Serializable` transactions with unique `idempotencyKey` constraints.
