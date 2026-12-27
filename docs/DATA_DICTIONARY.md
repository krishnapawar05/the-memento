# THE MEMENTO — Data Dictionary (Generated from `apps/api/prisma/schema.prisma`)

> Auto-generated directly from the active Prisma schema. Never edit field rows manually; regenerate whenever a migration changes the schema.
**Total models documented:** 75


## `User`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `email` | `String` | @unique |
| `displayName` | `String` | — |
| `passwordHash` | `String?` | — |
| `phone` | `String?` | — |
| `emailVerifiedAt` | `DateTime?` | @db.Timestamptz(3) |
| `marketingOptIn` | `Boolean` | @default(false) |
| `whatsappOptIn` | `Boolean` | @default(false) |
| `active` | `Boolean` | @default(true) |
| `sessions` | `Session[]` | — |
| `roles` | `UserRole[]` | — |
| `addresses` | `CustomerAddress[]` | — |
| `authTokens` | `AuthToken[]` | — |
| `wishlistItems` | `WishlistItem[]` | — |
| `recentlyViewed` | `RecentlyViewed[]` | — |
| `uploads` | `CustomerUpload[]` | — |
| `customisations` | `SavedCustomisation[]` | — |
| `productReviews` | `ProductReview[]` | — |
| `carts` | `Cart[]` | — |
| `orders` | `Order[]` | — |
| `redemptions` | `PromotionRedemption[]` | — |
| `bookings` | `Booking[]` | — |
| `enquiries` | `BookingEnquiry[]` | — |
| `aiRequests` | `AiGenerationRequest[]` | — |
| `generatedDesigns` | `GeneratedDesign[]` | — |
| `ownedAlbums` | `GalleryAlbum[]` | — |
| `galleryGrants` | `GalleryGrant[]` | — |
| `galleryFavs` | `GalleryFavourite[]` | — |
| `feedbackEntries` | `Feedback[]` | — |
| `supportTickets` | `SupportTicket[]` | — |
| `contactEnquiries` | `ContactEnquiry[]` | — |
| `coinWallet` | `CoinWallet?` | — |
| `coinTransactions` | `CoinTransaction[]` | — |
| `videoSessions` | `VideoWatchSession[]` | — |
| `gameSessions` | `GameSession[]` | — |
| `referralCode` | `String?` | @unique |
| `birthDate` | `DateTime?` | @db.Date |
| `anniversaryDate` | `DateTime?` | @db.Date |
| `loyaltyTier` | `LoyaltyTier` | @default(IVORY) |
| `referralsSent` | `ReferralRecord[]` | @relation("Referrer") |
| `referralReceived` | `ReferralRecord?` | @relation("ReferredUser") |
| `loyaltyEvents` | `LoyaltyMilestoneEvent[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @default(now()) @updatedAt @db.Timestamptz(3) |

## `Role`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `code` | `String` | @unique |
| `users` | `UserRole[]` | — |
| `permissions` | `RolePermission[]` | — |

## `Permission`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `code` | `String` | @unique |
| `roles` | `RolePermission[]` | — |

## `UserRole`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `userId` | `String` | @db.Uuid |
| `roleId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `role` | `Role` | @relation(fields: [roleId], references: [id], onDelete: Restrict) |

**Model-level indexes & constraints:** `@@id([userId, roleId])`, `@@index([roleId])`

## `RolePermission`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `roleId` | `String` | @db.Uuid |
| `permissionId` | `String` | @db.Uuid |
| `role` | `Role` | @relation(fields: [roleId], references: [id], onDelete: Cascade) |
| `permission` | `Permission` | @relation(fields: [permissionId], references: [id], onDelete: Restrict) |

**Model-level indexes & constraints:** `@@id([roleId, permissionId])`, `@@index([permissionId])`

## `Session`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `tokenDigest` | `String` | @unique @db.Char(64) |
| `csrfTokenDigest` | `String?` | @db.Char(64) |
| `audience` | `String` | @default("customer") |
| `ipAddress` | `String?` | — |
| `userAgent` | `String?` | — |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `lastActivityAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `expiresAt` | `DateTime` | @db.Timestamptz(3) |
| `revokedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId])`, `@@index([expiresAt])`

## `AuthToken`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `purpose` | `AuthTokenPurpose` | — |
| `tokenDigest` | `String` | @unique @db.Char(64) |
| `expiresAt` | `DateTime` | @db.Timestamptz(3) |
| `consumedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, purpose])`, `@@index([expiresAt])`

## `CustomerAddress`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `label` | `String` | — |
| `recipientName` | `String` | — |
| `phone` | `String` | — |
| `line1` | `String` | — |
| `line2` | `String?` | — |
| `city` | `String` | — |
| `state` | `String` | — |
| `postalCode` | `String` | — |
| `country` | `String` | @default("IN") @db.Char(2) |
| `isDefault` | `Boolean` | @default(false) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, isDefault])`

## `AdminActivityLog`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `actorId` | `String` | @db.Uuid |
| `actorName` | `String` | — |
| `sessionId` | `String` | @db.Uuid |
| `ipAddress` | `String?` | — |
| `action` | `String` | — |
| `module` | `String` | — |
| `entityId` | `String` | @db.Uuid |
| `previousValue` | `Json?` | — |
| `newValue` | `Json?` | — |
| `approvalStatus` | `String?` | — |
| `reason` | `String` | — |
| `requestId` | `String` | @db.Uuid |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([actorId, createdAt])`, `@@index([module, createdAt])`, `@@index([entityId, createdAt])`

## `AuditLog`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `actorId` | `String?` | @db.Uuid |
| `sessionId` | `String?` | @db.Uuid |
| `eventType` | `String` | — |
| `outcome` | `String` | — |
| `ipAddress` | `String?` | — |
| `userAgent` | `String?` | — |
| `requestId` | `String` | @db.Uuid |
| `metadata` | `Json?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([eventType, createdAt])`, `@@index([actorId, createdAt])`

## `MediaAsset`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `stem` | `String` | @unique |
| `alt` | `String` | — |
| `width` | `Int` | — |
| `height` | `Int` | — |
| `variantWidths` | `Int[]` | — |
| `rightsCleared` | `Boolean` | @default(false) |
| `fixture` | `Boolean` | @default(false) |
| `services` | `PhotographyService[]` | — |
| `projectCovers` | `PortfolioProject[]` | — |
| `galleryImages` | `GalleryImage[]` | — |
| `productCategories` | `ProductCategory[]` | — |
| `productImages` | `ProductImage[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `PhotographyService`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `title` | `String` | — |
| `summary` | `String` | — |
| `introduction` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `coverId` | `String` | @db.Uuid |
| `cover` | `MediaAsset` | @relation(fields: [coverId], references: [id], onDelete: Restrict) |
| `packages` | `ServicePackage[]` | — |
| `addOns` | `ServiceAddOn[]` | — |
| `projects` | `PortfolioProject[]` | — |
| `albums` | `GalleryAlbum[]` | — |
| `reviews` | `ServiceReview[]` | — |
| `bookings` | `Booking[]` | — |
| `enquiries` | `BookingEnquiry[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, position, id])`, `@@index([coverId])`

## `ServicePackage`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `slug` | `String` | — |
| `title` | `String` | — |
| `description` | `String` | — |
| `durationMinutes` | `Int?` | — |
| `amountMinor` | `Int?` | — |
| `currency` | `String?` | @db.Char(3) |
| `features` | `String[]` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `bookings` | `Booking[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([serviceId, slug])`, `@@index([serviceId, status, position])`

## `ServiceAddOn`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `slug` | `String` | — |
| `title` | `String` | — |
| `description` | `String` | — |
| `amountMinor` | `Int?` | — |
| `currency` | `String?` | @db.Char(3) |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([serviceId, slug])`, `@@index([serviceId, status, position])`

## `ServiceReview`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `quote` | `String` | — |
| `attribution` | `String` | — |
| `rating` | `Int` | — |
| `staffResponse` | `String?` | — |
| `approvedAt` | `DateTime?` | @db.Timestamptz(3) |
| `hidden` | `Boolean` | @default(false) |

**Model-level indexes & constraints:** `@@index([serviceId, hidden, approvedAt])`

## `PortfolioProject`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `title` | `String` | — |
| `summary` | `String` | — |
| `story` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `coverId` | `String` | @db.Uuid |
| `cover` | `MediaAsset` | @relation(fields: [coverId], references: [id], onDelete: Restrict) |
| `albumId` | `String?` | @unique @db.Uuid |
| `album` | `GalleryAlbum?` | @relation(fields: [albumId], references: [id], onDelete: SetNull) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, position, id])`, `@@index([serviceId, status])`, `@@index([coverId])`

## `GalleryAlbum`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `title` | `String` | — |
| `description` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `visibility` | `GalleryVisibility` | @default(PRIVATE) |
| `categorySlug` | `String?` | — |
| `ownerId` | `String?` | @db.Uuid |
| `owner` | `User?` | @relation(fields: [ownerId], references: [id], onDelete: SetNull) |
| `allowDownloads` | `Boolean` | @default(false) |
| `publicConsentGranted` | `Boolean` | @default(false) |
| `fixture` | `Boolean` | @default(false) |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `images` | `GalleryImage[]` | — |
| `videos` | `GalleryVideo[]` | — |
| `grants` | `GalleryGrant[]` | — |
| `shareLinks` | `GalleryShareLink[]` | — |
| `favourites` | `GalleryFavourite[]` | — |
| `project` | `PortfolioProject?` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([visibility, status, position, id])`, `@@index([serviceId, visibility, status])`, `@@index([categorySlug, visibility, status])`, `@@index([ownerId])`

## `GalleryImage`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `albumId` | `String` | @db.Uuid |
| `album` | `GalleryAlbum` | @relation(fields: [albumId], references: [id], onDelete: Restrict) |
| `assetId` | `String` | @db.Uuid |
| `asset` | `MediaAsset` | @relation(fields: [assetId], references: [id], onDelete: Restrict) |
| `caption` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `favourites` | `GalleryFavourite[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([albumId, assetId])`, `@@index([albumId, status, position, id])`, `@@index([assetId])`

## `GalleryVideo`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `albumId` | `String` | @db.Uuid |
| `album` | `GalleryAlbum` | @relation(fields: [albumId], references: [id], onDelete: Restrict) |
| `title` | `String` | — |
| `source` | `String` | — |
| `captions` | `String` | — |
| `rightsCleared` | `Boolean` | @default(false) |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([albumId, status, position, id])`

## `AboutContent`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `key` | `String` | @unique |
| `heading` | `String` | — |
| `story` | `String` | — |
| `studio` | `String` | — |
| `team` | `Json` | — |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `ProductCategory`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `name` | `String` | — |
| `description` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `parentId` | `String?` | @db.Uuid |
| `parent` | `ProductCategory?` | @relation("CategoryTree", fields: [parentId], references: [id], onDelete: Restrict) |
| `children` | `ProductCategory[]` | @relation("CategoryTree") |
| `coverId` | `String?` | @db.Uuid |
| `cover` | `MediaAsset?` | @relation(fields: [coverId], references: [id], onDelete: Restrict) |
| `products` | `Product[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, position, id])`, `@@index([parentId])`, `@@index([coverId])`

## `Product`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `name` | `String` | — |
| `subtitle` | `String` | — |
| `description` | `String` | — |
| `categoryId` | `String` | @db.Uuid |
| `category` | `ProductCategory` | @relation(fields: [categoryId], references: [id], onDelete: Restrict) |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `featured` | `Boolean` | @default(false) |
| `trending` | `Boolean` | @default(false) |
| `newArrival` | `Boolean` | @default(false) |
| `bestSeller` | `Boolean` | @default(false) |
| `tags` | `String[]` | — |
| `seoTitle` | `String?` | — |
| `seoDescription` | `String?` | — |
| `customisable` | `Boolean` | @default(false) |
| `customConfig` | `Json?` | — |
| `variants` | `ProductVariant[]` | — |
| `images` | `ProductImage[]` | — |
| `reviews` | `ProductReview[]` | — |
| `wishlistItems` | `WishlistItem[]` | — |
| `recentlyViewed` | `RecentlyViewed[]` | — |
| `customisations` | `SavedCustomisation[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([categoryId, status, position])`, `@@index([status, featured, position])`, `@@index([status, trending, position])`, `@@index([status, bestSeller, position])`, `@@index([status, newArrival, position])`

## `ProductVariant`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Restrict) |
| `sku` | `String` | @unique |
| `label` | `String` | — |
| `size` | `String` | — |
| `colour` | `String` | — |
| `colourHex` | `String` | @db.Char(7) |
| `material` | `String` | — |
| `priceMinor` | `Int` | — |
| `discountedPriceMinor` | `Int?` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `printWidthPx` | `Int?` | — |
| `printHeightPx` | `Int?` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(DRAFT) |
| `fixture` | `Boolean` | @default(false) |
| `inventory` | `Inventory?` | — |
| `images` | `ProductImage[]` | — |
| `customisations` | `SavedCustomisation[]` | — |
| `cartItems` | `CartItem[]` | — |
| `orderItems` | `OrderItem[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([productId, size, colour, material])`, `@@index([productId, status, position])`, `@@index([priceMinor])`

## `ProductImage`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Restrict) |
| `variantId` | `String?` | @db.Uuid |
| `variant` | `ProductVariant?` | @relation(fields: [variantId], references: [id], onDelete: SetNull) |
| `assetId` | `String` | @db.Uuid |
| `asset` | `MediaAsset` | @relation(fields: [assetId], references: [id], onDelete: Restrict) |
| `alt` | `String` | — |
| `position` | `Int` | @default(0) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([productId, position])`, `@@index([productId, position])`, `@@index([variantId])`, `@@index([assetId])`

## `Inventory`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `variantId` | `String` | @unique @db.Uuid |
| `variant` | `ProductVariant` | @relation(fields: [variantId], references: [id], onDelete: Restrict) |
| `onHand` | `Int` | @default(0) |
| `reserved` | `Int` | @default(0) |
| `reorderPoint` | `Int` | @default(5) |
| `version` | `Int` | @default(1) |
| `reservations` | `InventoryReservation[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `ProductReview`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Restrict) |
| `userId` | `String?` | @db.Uuid |
| `user` | `User?` | @relation(fields: [userId], references: [id], onDelete: SetNull) |
| `rating` | `Int` | — |
| `title` | `String` | — |
| `quote` | `String` | — |
| `attribution` | `String` | — |
| `staffResponse` | `String?` | — |
| `approvedAt` | `DateTime?` | @db.Timestamptz(3) |
| `hidden` | `Boolean` | @default(false) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([productId, hidden, approvedAt])`

## `WishlistItem`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Cascade) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, productId])`, `@@index([userId, createdAt])`

## `RecentlyViewed`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Cascade) |
| `viewedAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, productId])`, `@@index([userId, viewedAt])`

## `CustomerUpload`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `storageKey` | `String` | @unique |
| `originalFilename` | `String` | — |
| `mimeType` | `String` | — |
| `sizeBytes` | `Int` | — |
| `widthPx` | `Int` | — |
| `heightPx` | `Int` | — |
| `sha256` | `String` | @db.Char(64) |
| `purpose` | `String` | @default("customisation") |
| `validationStatus` | `UploadStatus` | @default(READY) |
| `validationMessage` | `String?` | — |
| `customisations` | `SavedCustomisation[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, createdAt])`

## `SavedCustomisation`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `productId` | `String` | @db.Uuid |
| `product` | `Product` | @relation(fields: [productId], references: [id], onDelete: Restrict) |
| `variantId` | `String` | @db.Uuid |
| `variant` | `ProductVariant` | @relation(fields: [variantId], references: [id], onDelete: Restrict) |
| `uploadId` | `String?` | @db.Uuid |
| `upload` | `CustomerUpload?` | @relation(fields: [uploadId], references: [id], onDelete: SetNull) |
| `customText` | `String` | @default("") |
| `fontFamily` | `String` | @default("Playfair Display") |
| `textColour` | `String` | @default("#171717") @db.Char(7) |
| `cropJson` | `Json` | — |
| `printCheckStatus` | `PrintCheckStatus` | — |
| `printCheckNotes` | `String` | — |
| `printCheckDetails` | `Json` | — |
| `status` | `CustomisationStatus` | @default(SAVED) |
| `cartItems` | `CartItem[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, productId, createdAt])`, `@@index([variantId])`, `@@index([uploadId])`

## `Offer`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `title` | `String` | — |
| `description` | `String` | — |
| `kind` | `CampaignKind` | @default(GENERAL) |
| `type` | `OfferType` | — |
| `value` | `Int` | — |
| `minSubtotalMinor` | `Int` | @default(0) |
| `maxDiscountMinor` | `Int?` | — |
| `firstOrderOnly` | `Boolean` | @default(false) |
| `usageLimit` | `Int?` | — |
| `perUserLimit` | `Int?` | — |
| `usedCount` | `Int` | @default(0) |
| `allowCoinStacking` | `Boolean` | @default(true) |
| `isFlashSale` | `Boolean` | @default(false) |
| `bannerHeadline` | `String?` | — |
| `priority` | `Int` | @default(0) |
| `productIds` | `Json` | @default("[]") |
| `categoryIds` | `Json` | @default("[]") |
| `customerIds` | `Json` | @default("[]") |
| `startsAt` | `DateTime` | @db.Timestamptz(3) |
| `endsAt` | `DateTime` | @db.Timestamptz(3) |
| `active` | `Boolean` | @default(true) |
| `fixture` | `Boolean` | @default(false) |
| `coupons` | `Coupon[]` | — |
| `redemptions` | `PromotionRedemption[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([active, startsAt, endsAt])`, `@@index([kind, active])`

## `Coupon`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `offerId` | `String` | @db.Uuid |
| `offer` | `Offer` | @relation(fields: [offerId], references: [id], onDelete: Restrict) |
| `code` | `String` | @unique |
| `active` | `Boolean` | @default(true) |
| `redemptions` | `PromotionRedemption[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([offerId])`

## `Cart`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `status` | `CartStatus` | @default(ACTIVE) |
| `version` | `Int` | @default(1) |
| `items` | `CartItem[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, status])`

## `CartItem`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `cartId` | `String` | @db.Uuid |
| `cart` | `Cart` | @relation(fields: [cartId], references: [id], onDelete: Cascade) |
| `variantId` | `String` | @db.Uuid |
| `variant` | `ProductVariant` | @relation(fields: [variantId], references: [id], onDelete: Restrict) |
| `customisationId` | `String?` | @db.Uuid |
| `customisation` | `SavedCustomisation?` | @relation(fields: [customisationId], references: [id], onDelete: SetNull) |
| `generatedDesignId` | `String?` | @db.Uuid |
| `generatedDesign` | `GeneratedDesign?` | @relation(fields: [generatedDesignId], references: [id], onDelete: SetNull) |
| `fingerprint` | `String` | — |
| `quantity` | `Int` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([cartId, fingerprint])`, `@@index([variantId])`, `@@index([customisationId])`, `@@index([generatedDesignId])`

## `Order`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `orderNumber` | `String` | @unique |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Restrict) |
| `sourceCartId` | `String?` | @db.Uuid |
| `sourceCartVer` | `Int?` | — |
| `idempotencyKey` | `String` | — |
| `orderStatus` | `OrderStatus` | @default(PENDING_CONFIRMATION) |
| `paymentStatus` | `PaymentStatus` | @default(PENDING) |
| `paymentMethod` | `String` | — |
| `deliveryOption` | `String` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `subtotalMinor` | `Int` | — |
| `discountMinor` | `Int` | @default(0) |
| `coinsApplied` | `Int` | @default(0) |
| `coinDiscountMinor` | `Int` | @default(0) |
| `shippingMinor` | `Int` | @default(0) |
| `taxMinor` | `Int` | @default(0) |
| `totalMinor` | `Int` | — |
| `couponCode` | `String?` | — |
| `promotionSnapshot` | `Json?` | — |
| `addressSnapshot` | `Json` | — |
| `policyAcceptedAt` | `DateTime` | @db.Timestamptz(3) |
| `items` | `OrderItem[]` | — |
| `events` | `OrderStatusEvent[]` | — |
| `redemptions` | `PromotionRedemption[]` | — |
| `paymentIntent` | `PaymentIntent?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, idempotencyKey])`, `@@index([userId, createdAt])`, `@@index([orderStatus, createdAt])`, `@@index([paymentStatus, createdAt])`

## `OrderItem`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `orderId` | `String` | @db.Uuid |
| `order` | `Order` | @relation(fields: [orderId], references: [id], onDelete: Restrict) |
| `variantId` | `String` | @db.Uuid |
| `variant` | `ProductVariant` | @relation(fields: [variantId], references: [id], onDelete: Restrict) |
| `sku` | `String` | — |
| `productSlug` | `String` | — |
| `productName` | `String` | — |
| `variantLabel` | `String` | — |
| `quantity` | `Int` | — |
| `unitPriceMinor` | `Int` | — |
| `lineSubtotalMinor` | `Int` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `customisationSnapshot` | `Json?` | — |
| `reservation` | `InventoryReservation?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([orderId])`, `@@index([variantId])`

## `InventoryReservation`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `inventoryId` | `String` | @db.Uuid |
| `inventory` | `Inventory` | @relation(fields: [inventoryId], references: [id], onDelete: Restrict) |
| `orderItemId` | `String` | @unique @db.Uuid |
| `orderItem` | `OrderItem` | @relation(fields: [orderItemId], references: [id], onDelete: Restrict) |
| `quantity` | `Int` | — |
| `status` | `ReservationStatus` | @default(HELD) |
| `expiresAt` | `DateTime` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, expiresAt])`, `@@index([inventoryId, status])`

## `OrderStatusEvent`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `orderId` | `String` | @db.Uuid |
| `order` | `Order` | @relation(fields: [orderId], references: [id], onDelete: Restrict) |
| `actorId` | `String?` | @db.Uuid |
| `previousStatus` | `String?` | — |
| `newStatus` | `String` | — |
| `note` | `String` | — |
| `trackingRef` | `String?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([orderId, createdAt])`

## `PromotionRedemption`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `offerId` | `String` | @db.Uuid |
| `offer` | `Offer` | @relation(fields: [offerId], references: [id], onDelete: Restrict) |
| `couponId` | `String?` | @db.Uuid |
| `coupon` | `Coupon?` | @relation(fields: [couponId], references: [id], onDelete: Restrict) |
| `orderId` | `String` | @db.Uuid |
| `order` | `Order` | @relation(fields: [orderId], references: [id], onDelete: Restrict) |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Restrict) |
| `discountMinor` | `Int` | — |
| `status` | `String` | @default("APPLIED") |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([orderId, offerId])`, `@@index([offerId, status])`, `@@index([userId, status])`

## `PaymentIntent`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `publicReference` | `String` | @unique |
| `orderId` | `String` | @unique @db.Uuid |
| `order` | `Order` | @relation(fields: [orderId], references: [id], onDelete: Restrict) |
| `provider` | `String` | — |
| `purpose` | `String` | @default("ORDER_PAYMENT") |
| `amountMinor` | `Int` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `status` | `String` | @default("PENDING") |
| `providerOrderId` | `String?` | @unique |
| `payments` | `Payment[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, createdAt])`

## `Payment`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `intentId` | `String` | @db.Uuid |
| `intent` | `PaymentIntent` | @relation(fields: [intentId], references: [id], onDelete: Restrict) |
| `provider` | `String` | — |
| `providerPaymentId` | `String?` | @unique |
| `providerOrderId` | `String?` | — |
| `method` | `String` | — |
| `amountMinor` | `Int` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `status` | `String` | — |
| `failureReason` | `String?` | — |
| `verifiedAt` | `DateTime?` | @db.Timestamptz(3) |
| `refunds` | `Refund[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([intentId, status])`, `@@index([status, createdAt])`

## `Refund`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `paymentId` | `String` | @db.Uuid |
| `payment` | `Payment` | @relation(fields: [paymentId], references: [id], onDelete: Restrict) |
| `requestKey` | `String` | @unique |
| `providerRefundId` | `String?` | @unique |
| `amountMinor` | `Int` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `reason` | `String` | — |
| `actorId` | `String?` | @db.Uuid |
| `status` | `RefundStatus` | @default(REQUESTED) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([paymentId, status])`

## `ProviderEvent`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `provider` | `String` | — |
| `eventId` | `String` | — |
| `eventType` | `String` | — |
| `targetReference` | `String?` | — |
| `signatureValid` | `Boolean` | — |
| `processedState` | `String` | @default("RECEIVED") |
| `metadata` | `Json?` | — |
| `receivedAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([provider, eventId])`, `@@index([processedState, receivedAt])`

## `BookingResource`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `code` | `String` | @unique |
| `name` | `String` | — |
| `active` | `Boolean` | @default(true) |
| `availability` | `BookingAvailability[]` | — |
| `allocations` | `BookingAllocation[]` | — |
| `bookings` | `Booking[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

## `BookingAvailability`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `resourceId` | `String` | @db.Uuid |
| `resource` | `BookingResource` | @relation(fields: [resourceId], references: [id], onDelete: Restrict) |
| `slotDate` | `String` | @db.Char(10) |
| `startTime` | `String` | @db.Char(5) |
| `endTime` | `String` | @db.Char(5) |
| `isBlocked` | `Boolean` | @default(false) |
| `reason` | `String?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([resourceId, slotDate, startTime])`, `@@index([slotDate, isBlocked])`

## `Booking`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `bookingNumber` | `String` | @unique |
| `userId` | `String?` | @db.Uuid |
| `user` | `User?` | @relation(fields: [userId], references: [id], onDelete: Restrict) |
| `serviceId` | `String` | @db.Uuid |
| `service` | `PhotographyService` | @relation(fields: [serviceId], references: [id], onDelete: Restrict) |
| `packageId` | `String` | @db.Uuid |
| `package` | `ServicePackage` | @relation(fields: [packageId], references: [id], onDelete: Restrict) |
| `resourceId` | `String` | @db.Uuid |
| `resource` | `BookingResource` | @relation(fields: [resourceId], references: [id], onDelete: Restrict) |
| `slotDate` | `String` | @db.Char(10) |
| `startTime` | `String` | @db.Char(5) |
| `endTime` | `String` | @db.Char(5) |
| `eventLocation` | `String` | — |
| `requirements` | `String` | @default("") |
| `customerName` | `String` | — |
| `customerEmail` | `String` | — |
| `customerPhone` | `String` | — |
| `source` | `BookingSource` | @default(ONLINE) |
| `bookingStatus` | `BookingStatus` | @default(PENDING_HOLD) |
| `paymentMode` | `BookingPaymentMode` | @default(ADVANCE) |
| `paymentStatus` | `PaymentStatus` | @default(PENDING) |
| `packageSnapshot` | `Json` | — |
| `addOnsSnapshot` | `Json` | — |
| `referenceUploadIds` | `String[]` | — |
| `subtotalMinor` | `Int` | — |
| `advanceDueMinor` | `Int` | — |
| `totalMinor` | `Int` | — |
| `paidMinor` | `Int` | @default(0) |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `holdExpiresAt` | `DateTime?` | @db.Timestamptz(3) |
| `idempotencyKey` | `String` | @unique |
| `providerOrderId` | `String?` | @unique |
| `allocation` | `BookingAllocation?` | — |
| `payments` | `BookingPayment[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, createdAt])`, `@@index([slotDate, bookingStatus])`, `@@index([bookingStatus, holdExpiresAt])`

## `BookingAllocation`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `bookingId` | `String` | @unique @db.Uuid |
| `booking` | `Booking` | @relation(fields: [bookingId], references: [id], onDelete: Restrict) |
| `resourceId` | `String` | @db.Uuid |
| `resource` | `BookingResource` | @relation(fields: [resourceId], references: [id], onDelete: Restrict) |
| `slotDate` | `String` | @db.Char(10) |
| `startTime` | `String` | @db.Char(5) |
| `endTime` | `String` | @db.Char(5) |
| `status` | `AllocationStatus` | @default(HELD) |
| `expiresAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([resourceId, slotDate, status])`, `@@index([status, expiresAt])`

## `BookingPayment`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `bookingId` | `String` | @db.Uuid |
| `booking` | `Booking` | @relation(fields: [bookingId], references: [id], onDelete: Restrict) |
| `kind` | `String` | — |
| `provider` | `String` | — |
| `providerPaymentId` | `String?` | @unique |
| `amountMinor` | `Int` | — |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `status` | `String` | — |
| `note` | `String?` | — |
| `recordedById` | `String?` | @db.Uuid |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([bookingId, createdAt])`

## `BookingEnquiry`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String?` | @db.Uuid |
| `user` | `User?` | @relation(fields: [userId], references: [id], onDelete: SetNull) |
| `serviceId` | `String?` | @db.Uuid |
| `service` | `PhotographyService?` | @relation(fields: [serviceId], references: [id], onDelete: SetNull) |
| `name` | `String` | — |
| `email` | `String` | — |
| `phone` | `String?` | — |
| `preferredDate` | `String?` | @db.Char(10) |
| `message` | `String` | — |
| `status` | `EnquiryStatus` | @default(OPEN) |
| `staffNote` | `String?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, createdAt])`

## `AiStudioConfig`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `key` | `String` | @unique |
| `enabledOps` | `String[]` | — |
| `styles` | `String[]` | — |
| `templates` | `Json` | — |
| `maxPerUserDay` | `Int` | @default(10) |
| `maxGlobalDay` | `Int` | @default(500) |
| `safetyEnabled` | `Boolean` | @default(true) |
| `updatedById` | `String?` | @db.Uuid |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `AiGenerationRequest`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `productType` | `String` | — |
| `operation` | `String` | — |
| `prompt` | `String` | @default("") |
| `style` | `String` | — |
| `templateId` | `String?` | — |
| `inputUploadId` | `String?` | @db.Uuid |
| `consentAcceptedAt` | `DateTime?` | @db.Timestamptz(3) |
| `status` | `AiRequestStatus` | @default(PENDING) |
| `provider` | `String` | — |
| `errorCode` | `String?` | — |
| `errorMessage` | `String?` | — |
| `idempotencyKey` | `String` | — |
| `designs` | `GeneratedDesign[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `completedAt` | `DateTime?` | @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, idempotencyKey])`, `@@index([userId, createdAt])`, `@@index([status, createdAt])`

## `GeneratedDesign`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `requestId` | `String?` | @db.Uuid |
| `request` | `AiGenerationRequest?` | @relation(fields: [requestId], references: [id], onDelete: SetNull) |
| `title` | `String` | — |
| `productType` | `String` | — |
| `variantId` | `String?` | @db.Uuid |
| `storageKey` | `String` | @unique |
| `mimeType` | `String` | — |
| `sizeBytes` | `Int` | — |
| `widthPx` | `Int` | — |
| `heightPx` | `Int` | — |
| `editJson` | `Json` | — |
| `printCheckStatus` | `PrintCheckStatus` | — |
| `printCheckNotes` | `String` | — |
| `printCheckDetails` | `Json` | — |
| `status` | `CustomisationStatus` | @default(SAVED) |
| `cartItems` | `CartItem[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, createdAt])`, `@@index([requestId])`

## `GalleryGrant`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `albumId` | `String` | @db.Uuid |
| `album` | `GalleryAlbum` | @relation(fields: [albumId], references: [id], onDelete: Cascade) |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `canDownload` | `Boolean` | @default(false) |
| `revokedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([albumId, userId])`, `@@index([userId, revokedAt])`

## `GalleryShareLink`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `albumId` | `String` | @db.Uuid |
| `album` | `GalleryAlbum` | @relation(fields: [albumId], references: [id], onDelete: Cascade) |
| `tokenDigest` | `String` | @unique @db.Char(64) |
| `allowDownloads` | `Boolean` | @default(false) |
| `expiresAt` | `DateTime` | @db.Timestamptz(3) |
| `revokedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdById` | `String` | @db.Uuid |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([albumId, revokedAt])`, `@@index([expiresAt])`

## `GalleryFavourite`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `albumId` | `String` | @db.Uuid |
| `album` | `GalleryAlbum` | @relation(fields: [albumId], references: [id], onDelete: Cascade) |
| `imageId` | `String` | @db.Uuid |
| `image` | `GalleryImage` | @relation(fields: [imageId], references: [id], onDelete: Cascade) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, imageId])`, `@@index([userId, albumId])`

## `Feedback`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String?` | @db.Uuid |
| `user` | `User?` | @relation(fields: [userId], references: [id], onDelete: SetNull) |
| `kind` | `FeedbackKind` | @default(FEEDBACK) |
| `rating` | `Int?` | — |
| `subject` | `String` | — |
| `message` | `String` | — |
| `attribution` | `String` | — |
| `attachmentUploadId` | `String?` | @db.Uuid |
| `status` | `ModerationStatus` | @default(PENDING) |
| `staffResponse` | `String?` | — |
| `approvedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, kind, createdAt])`, `@@index([userId, createdAt])`

## `ContactEnquiry`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String?` | @db.Uuid |
| `user` | `User?` | @relation(fields: [userId], references: [id], onDelete: SetNull) |
| `name` | `String` | — |
| `email` | `String` | — |
| `phone` | `String?` | — |
| `topic` | `String` | — |
| `message` | `String` | — |
| `status` | `EnquiryStatus` | @default(OPEN) |
| `staffNote` | `String?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, createdAt])`

## `SupportTicket`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `ticketNumber` | `String` | @unique |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `category` | `TicketCategory` | @default(GENERAL) |
| `orderId` | `String?` | @db.Uuid |
| `bookingId` | `String?` | @db.Uuid |
| `subject` | `String` | — |
| `status` | `TicketStatus` | @default(OPEN) |
| `messages` | `TicketMessage[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, createdAt])`, `@@index([status, createdAt])`

## `TicketMessage`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `ticketId` | `String` | @db.Uuid |
| `ticket` | `SupportTicket` | @relation(fields: [ticketId], references: [id], onDelete: Cascade) |
| `senderId` | `String` | @db.Uuid |
| `senderRole` | `String` | — |
| `body` | `String` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([ticketId, createdAt])`

## `FaqItem`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `category` | `String` | — |
| `question` | `String` | — |
| `answer` | `String` | — |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(PUBLISHED) |
| `fixture` | `Boolean` | @default(false) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, position])`

## `RewardConfig`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default("default") |
| `coinValueMinor` | `Int` | @default(100) |
| `minRedeemCoins` | `Int` | @default(10) |
| `maxCoinsPerOrder` | `Int` | @default(500) |
| `maxOrderDiscountBps` | `Int` | @default(5000) |
| `purchaseEarnRateBps` | `Int` | @default(200) |
| `reviewEarnCoins` | `Int` | @default(25) |
| `referralEarnCoins` | `Int` | @default(100) |
| `referralEnabled` | `Boolean` | @default(false) |
| `coinExpiryDays` | `Int` | @default(180) |
| `dailyVideoLimit` | `Int` | @default(5) |
| `dailyGameLimit` | `Int` | @default(5) |
| `activeGames` | `Json` | — |
| `isFixtureDefault` | `Boolean` | @default(true) |
| `updatedById` | `String?` | @db.Uuid |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `CoinWallet`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @unique @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `balance` | `Int` | @default(0) |
| `totalEarned` | `Int` | @default(0) |
| `totalRedeemed` | `Int` | @default(0) |
| `totalExpired` | `Int` | @default(0) |
| `version` | `Int` | @default(1) |
| `transactions` | `CoinTransaction[]` | — |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `CoinTransaction`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `walletId` | `String` | @db.Uuid |
| `wallet` | `CoinWallet` | @relation(fields: [walletId], references: [id], onDelete: Restrict) |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Restrict) |
| `type` | `CoinTxType` | — |
| `direction` | `CoinTxDirection` | — |
| `amount` | `Int` | — |
| `balanceAfter` | `Int` | @map("balance_after") |
| `source` | `String` | — |
| `idempotencyKey` | `String` | @unique |
| `orderId` | `String?` | @db.Uuid |
| `videoId` | `String?` | @db.Uuid |
| `gameSessionId` | `String?` | @db.Uuid |
| `reason` | `String?` | — |
| `actorId` | `String?` | @db.Uuid |
| `expiresAt` | `DateTime?` | @db.Timestamptz(3) |
| `expiredProcessed` | `Boolean` | @default(false) |
| `metadata` | `Json?` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, createdAt])`, `@@index([walletId, createdAt])`, `@@index([orderId])`, `@@index([direction, expiredProcessed, expiresAt])`

## `VideoCampaign`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `slug` | `String` | @unique |
| `title` | `String` | — |
| `description` | `String` | — |
| `videoUrl` | `String` | — |
| `durationSeconds` | `Int` | — |
| `minWatchRatioBps` | `Int` | @default(9000) |
| `rewardCoins` | `Int` | — |
| `dailyCapPerUser` | `Int` | @default(1) |
| `active` | `Boolean` | @default(true) |
| `fixture` | `Boolean` | @default(true) |
| `sessions` | `VideoWatchSession[]` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([active, createdAt])`

## `VideoWatchSession`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `campaignId` | `String` | @db.Uuid |
| `campaign` | `VideoCampaign` | @relation(fields: [campaignId], references: [id], onDelete: Restrict) |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `playbackToken` | `String` | @unique |
| `watchedSeconds` | `Int` | @default(0) |
| `startedAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `lastHeartbeatAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `completedAt` | `DateTime?` | @db.Timestamptz(3) |
| `rewardedAt` | `DateTime?` | @db.Timestamptz(3) |
| `claimKey` | `String?` | @unique |
| `status` | `String` | @default("WATCHING") |

**Model-level indexes & constraints:** `@@index([userId, campaignId, startedAt])`

## `GameSession`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `gameType` | `GameType` | — |
| `status` | `GameSessionStatus` | @default(STARTED) |
| `challengeData` | `Json` | — |
| `clientResult` | `Json?` | — |
| `score` | `Int?` | — |
| `rewardCoins` | `Int` | @default(0) |
| `idempotencyKey` | `String` | @unique |
| `startedAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `completedAt` | `DateTime?` | @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([userId, gameType, startedAt])`, `@@index([userId, startedAt])`

## `ReferralRecord`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `referrerId` | `String` | @map("referrer_id") @db.Uuid |
| `referrer` | `User` | @relation("Referrer", fields: [referrerId], references: [id], onDelete: Cascade) |
| `referredUserId` | `String` | @unique @map("referred_user_id") @db.Uuid |
| `referredUser` | `User` | @relation("ReferredUser", fields: [referredUserId], references: [id], onDelete: Cascade) |
| `referralCode` | `String` | — |
| `status` | `ReferralStatus` | @default(PENDING) |
| `qualifyingOrderId` | `String?` | @db.Uuid |
| `rewardCoins` | `Int` | @default(0) |
| `idempotencyKey` | `String` | @unique |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `qualifiedAt` | `DateTime?` | @db.Timestamptz(3) |
| `rewardedAt` | `DateTime?` | @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([referrerId, createdAt])`, `@@index([status])`

## `LoyaltyConfig`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default("default") |
| `birthdayRewardCoins` | `Int` | @default(50) |
| `anniversaryRewardCoins` | `Int` | @default(75) |
| `bronzeSpendMinor` | `Int` | @default(500000) |
| `goldSpendMinor` | `Int` | @default(1500000) |
| `heirloomSpendMinor` | `Int` | @default(3000000) |
| `abandonedCartHours` | `Int` | @default(24) |
| `isFixtureDefault` | `Boolean` | @default(true) |
| `updatedById` | `String?` | @db.Uuid |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `LoyaltyMilestoneEvent`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String` | @db.Uuid |
| `user` | `User` | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| `kind` | `String` | — |
| `year` | `Int` | — |
| `rewardCoins` | `Int` | — |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@unique([userId, kind, year])`, `@@index([userId, createdAt])`

## `SiteContentBlock`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `key` | `String` | @unique |
| `section` | `String` | — |
| `heading` | `String` | — |
| `subheading` | `String` | @default("") |
| `body` | `String` | @default("") |
| `ctaLabel` | `String?` | — |
| `ctaHref` | `String?` | — |
| `status` | `Publication` | @default(PUBLISHED) |
| `updatedById` | `String?` | @db.Uuid |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([section, status])`

## `SiteBanner`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `title` | `String` | — |
| `headline` | `String` | — |
| `description` | `String` | @default("") |
| `ctaLabel` | `String?` | — |
| `ctaHref` | `String?` | — |
| `placement` | `String` | @default("announcement") |
| `position` | `Int` | @default(0) |
| `status` | `Publication` | @default(PUBLISHED) |
| `startsAt` | `DateTime?` | @db.Timestamptz(3) |
| `endsAt` | `DateTime?` | @db.Timestamptz(3) |
| `updatedById` | `String?` | @db.Uuid |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([placement, status, position])`

## `WebsiteSetting`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default("default") |
| `brandName` | `String` | @default("THE MEMENTO") |
| `supportEmail` | `String?` | — |
| `supportPhone` | `String?` | — |
| `whatsappNumber` | `String?` | — |
| `studioAddress` | `String?` | — |
| `businessHours` | `String?` | — |
| `taxRateBps` | `Int` | @default(1200) |
| `currency` | `String` | @default("INR") @db.Char(3) |
| `announcement` | `String?` | — |
| `isFixture` | `Boolean` | @default(true) |
| `updatedById` | `String?` | @db.Uuid |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

## `NotificationRecord`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `audience` | `String` | @default("ALL_STAFF") |
| `channel` | `String` | @default("IN_APP") |
| `title` | `String` | — |
| `message` | `String` | — |
| `status` | `String` | @default("ACTIVE") |
| `createdBy` | `String?` | @db.Uuid |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([audience, status, createdAt])`

## `NotificationDelivery`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `userId` | `String?` | @db.Uuid |
| `recipient` | `String` | — |
| `template` | `String` | — |
| `channel` | `String` | — |
| `subject` | `String` | — |
| `body` | `String` | — |
| `status` | `String` | @default("PENDING_PROVIDER") |
| `attempts` | `Int` | @default(0) |
| `maxAttempts` | `Int` | @default(3) |
| `lastError` | `String?` | — |
| `providerRef` | `String?` | — |
| `isMarketing` | `Boolean` | @default(false) |
| `idempotencyKey` | `String` | @unique |
| `nextRetryAt` | `DateTime?` | @db.Timestamptz(3) |
| `deliveredAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, nextRetryAt])`, `@@index([userId, createdAt])`, `@@index([template, createdAt])`

## `NewsletterSubscription`

| Field | Type | Attributes / Constraints |
|---|---|---|
| `id` | `String` | @id @default(uuid()) @db.Uuid |
| `email` | `String` | @unique |
| `status` | `String` | @default("SUBSCRIBED") |
| `source` | `String` | @default("footer") |
| `consentedAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `unsubscribedAt` | `DateTime?` | @db.Timestamptz(3) |
| `createdAt` | `DateTime` | @default(now()) @db.Timestamptz(3) |
| `updatedAt` | `DateTime` | @updatedAt @db.Timestamptz(3) |

**Model-level indexes & constraints:** `@@index([status, createdAt])`
