# Database design and ER diagrams

**Status: proposed logical Prisma models and PostgreSQL invariants.** PRD §14. Names below are PascalCase Prisma models, mapped to snake_case tables. Use UUID identifiers, UTC timestamptz for events, an explicit business time zone for schedules and daily limits, and integer minor currency units with an ISO currency code. Use bounded integers for quantities/coins and serialize large monetary integers as decimal strings in the API. Use versioned JSON only for bounded snapshots, metadata and configuration with a known schema. Primary keys and creation timestamps are implicit unless stated.

## Identity, audit and settings

| Prisma model | Ownership and fields | Keys and invariants |
| --- | --- | --- |
| User | Normalised email, display name, password hash, verification, status, timestamps | Unique normalised email. Suspend or pseudonymise where applicable, preserving retained financial and audit references. |
| Role, Permission | Stable role and permission codes | Unique code per table. Reserved roles Customer, Admin and Super Admin. |
| UserRole, RolePermission | Join users to roles and roles to permission codes | Composite primary keys and reverse indexes. Guard last active Super Admin in the service. |
| Session | User FK, token digest, expiration, last activity, revocation | Unique digest, index user and expiry. Store recovery/verification tokens as expiring purpose-bound digests. |
| CustomerAddress | User FK, label, recipient, phone, address fields and default flag | Index user. Partial unique default per user/category if multiple address purposes are approved. Snapshot into orders. |
| AdminActivityLog | Actor ID/name snapshot, action, module/page, entity, before/after, reason, UTC timestamp, IP or session reference, approval state, correlation ID, optional reverts-entry FK | Index actor/time, module/time, target/time. Append-only; approval and reversion are separate linked actions. |
| AuditLog | Actor or system, event type, security outcome, context, optional actor/session reference and correlation ID | Index event/time and actor/time. Append-only security/system events, distinct from business change history. |
| WebsiteSetting | Key, validated typed value, version, visibility, updated-by user | Unique key. Public API exposes only allowlisted public settings. Provider secrets remain outside PostgreSQL. |

## Catalogue, commerce and payment

| Prisma model | Ownership and fields | Keys and invariants |
| --- | --- | --- |
| Category | Optional parent FK, slug, name, position, status | Unique slug; index parent/status. Reject cycles. |
| Product | Category FK, slug, descriptive and SEO fields, list/discount defaults, customisation rules, status, merchandising flags/tags | Unique slug; index category/status, published status/time. Add search index and sort/filter indexes from query plans. |
| ProductVariant | Product FK, SKU, size, colour, material, price overrides, optional print spec, status | Unique SKU and canonical option combination per product. Verify active variant, option and dimensional rules on purchase. Non-negative prices; discount does not exceed effective list price. |
| ProductImage | Product FK, optional variant FK, MediaAsset FK, alt text, position | Unique position per product; ensure optional variant belongs to the product. |
| Inventory | Unique variant FK, on-hand, reserved, reorder point, version | (0 ≤ reserved ≤ onHand); conditional updates or row locks. Index low-stock queries after measurement. |
| InventoryReservation | Order item and inventory FKs, quantity, expiration, state | One reservation per order item unless split allocation is later approved. Index state/expiry; consume or release once. |
| Cart, CartItem | Cart belongs to customer; line references cart, variant and optional immutable custom/design version, quantity | One active cart per customer via partial unique index. Unique cart/line fingerprint built from variant and design, positive quantity. Cart version for concurrent edits. Guest checkout remains a decision. |
| Order, OrderItem | Order belongs to customer and source cart ID/version; immutable item, price, discounts, tax, shipping, address, SKU and design snapshots; fulfilment and financial statuses | Unique order number and cart/checkout version. Index customer/time and status/time. Positive quantities; totals reconcile algebraically; prevent mutation of financial snapshots. |
| OrderStatusEvent | Order FK, actor, old/new state, tracking data, time | Index order/time. Track shipment and fulfilment independently of payment. |
| WishlistItem, RecentlyViewed | Customer/product join and activity timestamps | Unique user/product in each. Index user/time and cap recently viewed retention. |
| Offer | Type/value, min subtotal, max discount, schedule, first-order/usage rules, status, optional content | Valid values and end after start. Index status/start/end. Additional target joins for products, categories and customers with unique composite keys. |
| Coupon, PromotionRedemption | Coupon references offer and unique normalised code; redemption links offer/optional coupon, order and customer with reserved/applied/released state | Unique order/offer; index offer, coupon and customer by state. Resolve promotion scopes in the server quote and check usage under lock. |
| PaymentIntent | Exactly one Order FK or Booking FK, purpose, amount, currency, status and public reference | XOR check. Unique order intent and booking/installment identity (deposit, balance or full per policy); prevent mutually incompatible active obligations. |
| Payment | Intent FK, provider, external order/payment refs, method, amount, currency, status, timestamps | Unique provider/external IDs where present. Enforce at most one accepted settlement per intent. Record all external captures and surface duplicate captures for reconciliation/refund. |
| Refund | Payment FK, requested amount, reason, actor or system, external reference, status | Unique request key and provider/refund reference. Sum of pending plus successful refunds cannot exceed captured amount under lock. |
| ProviderEvent | Provider, event ID, type, target refs, verification/processing state and bounded metadata | Unique provider/event ID; index state/received time. Use for payment and other approved inbound events. |
| PaymentReconciliationEntry | Attempt or unmatched external reference, run time, expected/actual state and amount, outcome | Query open discrepancies by time. Link attempted fixes to recorded events; preserve provider financial references. |

```mermaid
erDiagram
  User ||--o{ UserRole : holds
  Role ||--o{ UserRole : assigns
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : defines
  User ||--o{ Session : opens
  User ||--o{ CustomerAddress : saves
  User o|--o{ AdminActivityLog : acts
  User o|--o{ AuditLog : triggers
  User o|--o{ WebsiteSetting : updates
  Category o|--o{ Category : contains
  Category ||--o{ Product : groups
  Product ||--o{ ProductVariant : offers
  Product ||--o{ ProductImage : displays
  MediaAsset ||--o{ ProductImage : backs
  ProductVariant ||--|| Inventory : tracks
  Inventory ||--o{ InventoryReservation : reserves
  User ||--o{ Cart : owns
  Cart ||--o{ CartItem : contains
  ProductVariant ||--o{ CartItem : selects
  Cart ||--o{ Order : converts
  User ||--o{ Order : places
  Order ||--|{ OrderItem : contains
  Order ||--o{ OrderStatusEvent : tracks
  ProductVariant ||--o{ OrderItem : snapshots
  OrderItem ||--|o InventoryReservation : requires
  Offer ||--o{ Coupon : supplies
  Offer ||--o{ PromotionRedemption : applies
  Coupon o|--o{ PromotionRedemption : codes
  Order ||--o{ PromotionRedemption : records
  Order o|--|o PaymentIntent : pays
  Booking o|--o{ PaymentIntent : pays
  PaymentIntent ||--o{ Payment : attempts
  Payment ||--o{ Refund : reverses
  Payment o|--o{ PaymentReconciliationEntry : reconciles
  Payment o|--o{ ProviderEvent : references
```

## Photography, galleries and AI

| Prisma model | Ownership and fields | Keys and invariants |
| --- | --- | --- |
| PhotographyService, ServicePackage | Service category/slug, descriptions and status; package belongs to service and defines duration, inclusion, prices, deposit policy reference | Unique service slug and package key within service; positive duration, non-negative price. |
| ServiceAddOn | Package FK, name, price, optional duration and active status | Unique key per package; include selections in immutable quote snapshot. |
| BookingResource, Availability | Resource represents bookable photographer/studio/capacity unit; availability references resource and optionally a service | Index resource/start/end; end > start; validate availability bounds and exclusion windows in business time zone. |
| Booking, BookingAllocation | Requester user FK where registered, package FK, event location, snapshots, reference uploads, timestamps, booking/approval status, source. Allocation references booking and resource, holds interval, expiry and state | Index customer/time and status/time. Exclusion on resource plus overlapping UTC interval for held/confirmed allocations. For offline entries require staff actor and customer contact, even without an account. |
| PortfolioProject | Title/slug/category, public description and optional album link, publish state | Unique slug; index publish state/category. Only published rights-cleared assets appear. |
| GalleryAlbum, GalleryImage | Album visibility, label, optional customer owner or booking; image belongs to album and points to MediaAsset, with alt text/order | Unique album slugs where public, image slot per album, index visibility/publish state. Public read requires consent/rights and published derivative. Private reads scope album and image together. |
| GalleryGrant, GalleryShare, GalleryFavourite | Album/user access and download flag; share token digest with expiry/revocation and narrower scope; user/image favourite | Unique album/user and user/image; share digest unique; index expiry and album. Effective permission intersects album, grant and share scope. |
| CustomerUpload, MediaAsset | Upload user, purpose, quarantine state, consent, validation results, asset link. Asset has bucket/key, type, size, dimensions, privacy, checksum and retention state | Unique bucket/key and upload/intent. Index owner/time, status/expiry. Explicit booking/review/generation input joins bind validated uploads to approved use. |
| AiGenerationRequest | User, operation, variant/template, prompt and style, policy/config version, inputs, job refs, provider refs, quota state and status | Unique customer/idempotency key and provider request ref where present. Index user/time and pending state. |
| GeneratedDesign, DesignVersion | Owner, source request, immutable versions with preview/private print asset refs, dimensions and quality result bound to variant/print-spec version | Unique design/version. Validate ownership and approved print version when freezing a cart/order line. Manual customisation may have no generation request. |

```mermaid
erDiagram
  PhotographyService ||--o{ ServicePackage : packages
  ServicePackage ||--o{ ServiceAddOn : enables
  ServicePackage ||--o{ Booking : books
  User o|--o{ Booking : requests
  BookingResource ||--o{ Availability : opens
  BookingResource ||--o{ BookingAllocation : schedules
  Booking ||--o{ BookingAllocation : reserves
  Booking ||--o{ PaymentIntent : bills
  Booking o|--o{ GalleryAlbum : produces
  PortfolioProject o|--|o GalleryAlbum : features
  User o|--o{ GalleryAlbum : owns
  GalleryAlbum ||--o{ GalleryImage : contains
  GalleryAlbum ||--o{ GalleryGrant : grants
  GalleryAlbum ||--o{ GalleryShare : shares
  GalleryImage ||--o{ GalleryFavourite : saves
  MediaAsset ||--o{ GalleryImage : backs
  User ||--o{ CustomerUpload : submits
  MediaAsset o|--o{ CustomerUpload : stores
  User ||--o{ AiGenerationRequest : starts
  AiGenerationRequest o|--o{ GeneratedDesign : creates
  User ||--o{ GeneratedDesign : owns
  GeneratedDesign ||--|{ DesignVersion : versions
  DesignVersion o|--o{ CartItem : personalises
  DesignVersion o|--o{ OrderItem : freezes
```

## Rewards, engagement and operations

| Prisma model | Ownership and fields | Keys and invariants |
| --- | --- | --- |
| CoinWallet, CoinTransaction | One wallet per user; signed append-only earn/redeem/expire/reversal/adjustment deltas with event, reason, effective time and optional staff actor | Unique user wallet and wallet/event key. Nonzero delta; available balance cannot go below zero. Wallet totals are projections reconciled to the ledger. |
| CoinLot, CoinAllocation, CoinHold | Credit lot with expiry; allocation from lot against debit; pending checkout hold ties coins to order and lot reservations | Unique credit transaction/lot and debit/lot allocation. Lot quantities and holds cannot exceed unspent credit. Index expirations/state; expiry processes unspent amounts only and resolves outstanding holds consistently. |
| RewardActivity, RewardClaim | Activity type, enabled state, value, caps and rule version; claim owns evidence key and attributed session/transaction | Unique user/activity/claim key. Index user/activity/bucket time. Allocate daily play/earn budgets under a per-user/activity day lock or counter row. |
| VideoCampaign, VideoSession | Campaign links reward activity with media/provider and completion rule; session links user/campaign with expiry and verified completion evidence | Unique verified session claim, index campaign/user/time. Video open alone has no reward. |
| GameSession | User, activity, game type/rule version, state, result and expiry | Stable session key; server verifies allowed state/attempt and awards at most once. Count sessions consistently with approved play-limit policy. |
| ReferralRecord | Referrer, referred user, invite or campaign key, status and qualifying event | Unique referred user per approved attribution rule, reject self-referrals, use deduped qualifying event. |
| Review | Author, rating, product XOR service target, optional purchase/booking evidence, photos and moderation | Rating 1–5; require owned evidence if review policy requires it. Index target/moderation/created time. |
| Feedback | Author or contact reference, kind (feedback/suggestion/complaint), text, attachments and status | Index status/time and author/time. Only approved testimonials can publish. |
| SupportTicket, TicketMessage | Customer/contact, optional order or booking reference, topic, status, assignment and message history | Unique ticket number, queue/status/time and customer/time. Verify owner of referenced objects. |
| Notification, NotificationDelivery | Recipient, template, domain event and channel preferences; delivery attempts with provider status and timestamps | Unique recipient/event/template and channel. Track attempts and consent; index delivery retry state/time. |
| ContentEntry, MarketingSubscription | Validated versioned content for pages, banners, testimonials, FAQs and campaigns; subscription with status and consent evidence | Stable content slot/slug, one published version per slot. Unique normalised channel/contact. |
| BusinessEvent, OutboxJob, IdempotencyRecord | Verified internal analytics facts; durable post-commit jobs; actor/route/key and request digest/canonical response | Unique event/dedup keys, job state/runAt index, scope/key uniqueness with expiry. Durable financial uniqueness remains in domain tables. |

```mermaid
erDiagram
  User ||--|o CoinWallet : owns
  CoinWallet ||--o{ CoinTransaction : records
  CoinTransaction ||--|o CoinLot : credits
  CoinTransaction ||--o{ CoinAllocation : debits
  CoinLot ||--o{ CoinAllocation : consumes
  CoinWallet ||--o{ CoinHold : holds
  Order ||--|o CoinHold : reserves
  RewardActivity ||--o{ VideoCampaign : rewards
  VideoCampaign ||--o{ VideoSession : tracks
  RewardActivity ||--o{ GameSession : configures
  User ||--o{ RewardClaim : submits
  RewardActivity ||--o{ RewardClaim : qualifies
  RewardClaim o|--|o CoinTransaction : credits
  User ||--o{ ReferralRecord : refers
  User ||--o{ Review : writes
  User o|--o{ Feedback : submits
  User o|--o{ SupportTicket : owns
  SupportTicket ||--o{ TicketMessage : contains
  User ||--o{ Notification : receives
  Notification ||--o{ NotificationDelivery : dispatches
```

## Transaction and migration plan

1. **Checkout.** Lock the cart/version and reprice against active variants, stock, approved delivery, promotions, and optional wallet rules. Revalidate design eligibility. In one transaction create order and snapshots, reserve inventory/promotion/coins, create the intent and queue initiation. Return the same order on retry. Lock resources in a stable order and retry transient conflicts with bounded attempts.
2. **Payment, expiry and refunds.** Verify signed events and authoritative amount, currency and references. Deduplicate and lock the intent, order/booking and held resources before applying a legal transition. Commit accepted settlement, conversion of holds, and downstream events together. Expiry uses the same locks. Route a late/double capture to reconciliation and policy-driven recovery if the hold no longer exists. Refund initiation reserves refundable balance, then dispatches externally after commit. A verified refund event settles it, with idempotent financial and reward adjustments. Never silently re-add stock before return state permits it.
3. **Booking.** Check resource availability and booking policy, acquire resource locks in stable order, retire expired holds and insert allocations and price snapshots atomically. A manual booking shares the same path and records its audit entry. Confirmation validates held resources and current payment/approval conditions. The database rejects intersecting active intervals even if requests race. Lock the same resource when changing availability so a closure cannot invalidate an active allocation without explicit resolution.
4. **Rewards.** Lock wallet and applicable daily limit bucket, insert a unique claim and append ledger/lot changes in one transaction. Apply oldest expiring usable credits first unless policy specifies another allocation rule. Use the same wallet lock for redemption, reservation release, expiry, refunds and manual adjustments. Reverse via compensating entries, using the approved policy if earned coins were already spent.
5. **AI/media.** Reserve quota and persist the request plus job atomically. Validate customer ownership and scan state at submission and attachment. Asynchronously confirm provider results, persist authorised derivative references and settle quota exactly once. Reject purchase before a design is validated for the selected print constraints. Garbage-collect unattached/expired objects only under retention rules.
6. **Administrative changes.** Lock or version-check the target and save the operational mutation, redacted before/after and any approval/outbox event in one PostgreSQL transaction. A controlled reversion runs allowed domain commands and appends another entry.
7. **Migrations.** Use Prisma for models, enums, normal FKs, uniques and indexes. Use reviewed SQL migrations for partial uniques, validated checks, interval exclusion (extension/host support pending) and database grants. Index FK/query paths and avoid duplicate covering indexes. Lock in a resource-row serialization fallback if the host cannot support exclusion before booking implementation. Use `RESTRICT` or controlled anonymisation for financial and audit history and cascade only disposable child records. Rehearse migrations on empty and populated staging data and review backup/rollback implications.

## Phase 02 implemented baseline

The [Prisma schema](../apps/api/prisma/schema.prisma) and [migrations](../apps/api/prisma/migrations) implement the photography, portfolio and public gallery tables with editorial status, fixture flags, gallery classification and rights checks. Service reviews support approved-only projection. Identity tables currently supply server-side sessions and scoped grants for management. PostgreSQL rejects UPDATE, DELETE and TRUNCATE on `AdminActivityLog` via a statement trigger, and administrative writes append their snapshots in the mutation transaction. The broader logical model above remains the roadmap for later phases.
