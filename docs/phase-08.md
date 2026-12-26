# Phase 08 | Private Customer Gallery, Reviews, Feedback and Customer Support

Completion report for Phase 08 of THE MEMENTO. Extends the Phase 01–07 foundation with owner-isolated private galleries, expiring/revocable share links, moderated feedback/reviews connected to the homepage, customer support tickets, FAQs, contact enquiries and draft legal policy pages.

## Delivered features

### Private customer gallery (`My Gallery`)
- **Database & migration** (`20261225000800_private_gallery_reviews_support`):
  - Extended `GalleryAlbum` with `ownerId`, `allowDownloads`, `publicConsentGranted`, `grants`, `shareLinks` and `favourites`.
  - Extended `GalleryImage` with `favourites`.
  - Added `GalleryGrant`, `GalleryShareLink` (stores SHA-256 `tokenDigest` only, never plaintext) and `GalleryFavourite`.
- **Customer & public API** (`apps/api/src/modules/community/private-gallery-router.ts`):
  - `GET /api/v1/me/galleries`: owner/granted private albums, private customer uploads and saved studio designs.
  - `GET /api/v1/me/galleries/:albumId`: album details, images, favourites and active non-expired/unrevoked share links (owner-only).
  - `PUT / DELETE /api/v1/me/gallery-favourites/:imageId`: favourite toggles scoped to authorised albums.
  - `GET /api/v1/me/galleries/:albumId/images/:imageId/download`: enforces `canDownload` (`403 DOWNLOAD_DISABLED` otherwise), serves `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
  - `POST /api/v1/me/galleries/:albumId/shares` & `DELETE /api/v1/me/galleries/:albumId/shares/:shareId`: owner creates expiring share link (plaintext returned once) and revokes links at any time.
  - `GET /api/v1/gallery-shares/:token`: public redemption of unrevoked, non-expired tokens only (`404 SHARE_EXPIRED` otherwise).
  - Admin `POST /api/v1/admin/galleries/:albumId/grants` & `DELETE /api/v1/admin/galleries/:albumId/grants/:userId` gated on `gallery.manage` with append-only `AdminActivityLog`.
- **Frontend UI** (`apps/web/src/features/community/my-gallery-pages.tsx`):
  - `/account/gallery` (albums, saved designs, private uploads), `/account/gallery/:albumId` (grid, favourites, accessible Radix Dialog lightbox with arrow-key navigation, download link, expiring share-link creator/table/revoker) and `/gallery/share/:token` (read-only shared gallery viewer with expired/revoked state).

### Feedback, reviews & moderation
- **Database**: added `ModerationStatus`, `FeedbackKind`, `Feedback` model and `staffResponse` on `ProductReview` and `ServiceReview`.
- **Customer uploads**: widened `CustomerUpload.purpose` enum to accept `"review_attachment"` with existing server-side `sharp` validation and private storage.
- **API** (`apps/api/src/modules/community/router.ts`):
  - Public `GET /api/v1/testimonials` returns only approved `TESTIMONIAL` feedback and approved, non-hidden `ServiceReview` items.
  - Customer `POST /api/v1/feedback`, `GET /api/v1/me/feedback`, `POST /api/v1/reviews/product/:productId`, `POST /api/v1/reviews/service/:serviceSlug`.
  - Admin (`feedback.moderate`) `GET /api/v1/admin/feedback`, `POST /api/v1/admin/feedback/:id/moderate`, `POST /api/v1/admin/reviews/:kind/:id/moderate` (approve/reject/hide + `staffResponse` + append-only `AdminActivityLog`).
- **Frontend UI** (`apps/web/src/features/community/feedback-page.tsx` & `LiveHomePage` in `apps/web/src/app/app.tsx`):
  - `/feedback` supports star ratings, type selection, optional private photo attachment upload and customer submission history with moderation status and studio responses.
  - Homepage now loads approved testimonials from `GET /api/v1/testimonials` (showing empty state when none are approved).

### Customer support & contact
- **Database**: added `TicketStatus`, `TicketCategory`, `ContactEnquiry`, `SupportTicket`, `TicketMessage` and `FaqItem`.
- **API** (`apps/api/src/modules/community/support-router.ts`):
  - Public `GET /api/v1/faqs` (published FAQs only) and rate-limited `POST /api/v1/contact-enquiries`.
  - Customer `GET / POST /api/v1/support-tickets`, `GET /api/v1/support-tickets/:id`, `POST /api/v1/support-tickets/:id/messages` verifying ownership of `orderId` and `bookingId` references.
  - Admin (`support.manage`) `GET /api/v1/admin/contact-enquiries`, `GET /api/v1/admin/support-tickets`, `POST /api/v1/admin/support-tickets/:id/reply` with append-only `AdminActivityLog`.
- **Frontend UI** (`apps/web/src/features/community/support-pages.tsx`):
  - `/contact`, `/faq`, `/account/support` and `/account/support/:id`.
  - WhatsApp support button uses `VITE_WHATSAPP_NUMBER` when configured; otherwise clearly states that an approved B2World contact number is pending.

### Draft legal policy pages
- `apps/web/src/features/community/policy-page.tsx` implements `/policies/privacy`, `/policies/terms`, `/policies/shipping` and `/policies/refunds` as structured draft outlines explicitly marked pending B2World legal sign-off (`D06`, `D09`). No official legal policies or contact details are fabricated.

## Verification

- `npm run db:generate`: passed (`Prisma Client v6.19.3`).
- `npm run typecheck`: passed (`@memento/api` and `@memento/web`, plus `tsconfig.seed.json`).
- `npm run lint`: passed (`eslint .`).
- `npm run build`: passed (`@memento/api` and `@memento/web`).
- Migration `20261225000800_private_gallery_reviews_support`: applied cleanly to local PostgreSQL (`127.0.0.1:55483`) and on fresh isolated test schemas alongside all 7 prior migrations.
- `npm run test:phase08` (`scripts/verify-phase08.mjs`): passed:
  - Private gallery isolation (`404` across customers for album, favourite, download, share creation).
  - Download permissions (`403` when disabled; `200` with `private, no-store` and `nosniff` when enabled).
  - Expiring and revocable share links (create, redeem, revoke, expired token returns `404`).
  - Admin grant/revoke access + append-only `AdminActivityLog`.
  - Feedback upload, moderation lifecycle (hidden before approval, public after approval, hidden/rejected excluded) and `staffResponse`.
  - Published-only FAQs, rate-limited contact enquiries, support ticket ownership (cross-account `orderId` and ticket access rejected with `404`), Admin replies and audit logs (`>= 6` Phase 08 audit entries).
  - Playwright + axe WCAG 2 A/AA passed with zero violations, zero page errors and zero horizontal overflow across all 8 mandatory viewports (`360, 390, 430, 768, 1024, 1366, 1440, 1600 px`) on `/account/gallery`, `/account/gallery/:albumId`, `/gallery/share/:token`, `/feedback`, `/contact`, `/faq`, `/account/support` and `/policies/privacy`.
- Visual screenshot inspection (`artifacts/phase-08/` at `390 px` and `1440 px`) completed; fixed:
  - `360 px` horizontal overflow on `/feedback` caused by intrinsic file input width and long select label (`community.css`, `feedback-page.tsx`).
  - Active share-link query now excludes expired links (`expiresAt > now`).
  - Removed raw env var identifier from user-facing WhatsApp notice on `/contact`.
  - Changed `.policy-sections` to a balanced 2×2 grid on desktop.

## Open dependencies & limitations

- **WhatsApp contact number**: set `VITE_WHATSAPP_NUMBER` once B2World approves the official support number.
- **Email/WhatsApp messaging delivery**: enquiry and ticket notifications await provider credentials (`D13`).
- **Official legal text**: Privacy, Terms, Shipping and Refund pages remain structured draft outlines awaiting B2World legal approval (`D06`, `D09`).
- **Studio contact details & FAQs**: verified studio address, phone, hours and published FAQ entries await B2World-approved content.
- **Admin UI portals**: Phase 08 exposes complete permission-protected backend APIs for gallery grants, moderation and support replies; full Admin/Super Admin UI dashboards are scheduled for their dedicated phase.
- **Production deployment**: not executed; awaits approval.
