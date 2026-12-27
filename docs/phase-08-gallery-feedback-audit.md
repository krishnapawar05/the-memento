# THE MEMENTO — Section 8 Compliance Audit (Customer Gallery & Feedback System)

**Date:** 2026-12-28  
**PRD Source:** Section 8 — Customer Gallery & Feedback System  
**Stack:** React + TypeScript + Vite (`apps/web`), Express.js (`apps/api`), PostgreSQL + Prisma ORM

---

## 1. Public Gallery Features & Content Categories
- **Public gallery route (`/gallery`, `/gallery/:albumSlug`)** — [gallery.tsx](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/web/src/features/photography/gallery.tsx), [public-router.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/modules/photography/public-router.ts)
- **Supported categories:** Dynamic DB-backed categories from published `GalleryAlbum` + `PhotographyService` records (wedding, pre-wedding, engagement, birthday, maternity, baby, family, couple, portrait, fashion, corporate, events, product photography, featured projects — seeded fixtures labelled clearly).

| # | Public Gallery Feature | Status | Implementation Notes |
|---|---|---|---|
| 1 | Category filters | Implemented and verified | URL-synced `?category=` filter backed by `GET /api/v1/galleries` |
| 2 | Grid and masonry layouts | Implemented and verified | Accessible `aria-pressed` toggle (`?layout=grid\|masonry`) |
| 3 | Full-screen image viewing (+ zoom + swipe) | Implemented and verified | Added `Zoom` toggle (`1x`/`1.65x`), touch swipe left/right navigation, keyboard `ArrowLeft`/`ArrowRight` |
| 4 | Accessible lightbox | Implemented and verified | Radix `Dialog` with focus restoration, `aria-live` counter, keyboard dismissal |
| 5 | Pagination / lazy loading | Implemented and verified | Server-paginated (`page`/`limit`), `loading="lazy"` + WebP `srcSet` |
| 6 | Optional video gallery | Implemented and verified | Public `GalleryVideo` section with `<track kind="captions">` |
| 7 | Social sharing | Implemented and verified | Copy link, WhatsApp share, and native `navigator.share` when supported |

## 2. Private Customer Gallery (All 7 Requirements)

| # | Requirement | Status | Implementation Notes |
|---|---|---|---|
| 1 | Private gallery links | Implemented and verified | `/account/gallery/:albumId` backed by `GET /api/v1/me/galleries/:albumId` (`no-store`) |
| 2 | Auth / secure access tokens | Implemented and verified | Owner or active `GalleryGrant` required; share tokens stored only as SHA-256 hex digest (`tokenDigest`) |
| 3 | Download permissions | Implemented and verified | Backend-enforced `403 DOWNLOAD_DISABLED` on both `/me/galleries/:albumId/images/:imageId/download` and `/gallery-shares/:token/images/:imageId/download` |
| 4 | Favourite photographs | Implemented and verified | `PUT`/`DELETE /me/gallery-favourites/:imageId` (`GalleryFavourite` composite unique) + **Favourites filter toggle** on album page |
| 5 | Album organisation | Implemented and verified | Separates authorised photography albums, saved AI designs, and personal customer uploads |
| 6 | Shareable links with expiry & revocation | Implemented and verified | Configurable expiry (`1–720h`), optional download flag, one-time token display, owner/Admin revocation |
| 7 | Admin-controlled access | Implemented and verified | `GET /admin/galleries/:albumId/access`, `POST/DELETE /admin/galleries/:albumId/grants`, `PATCH /admin/galleries/:albumId/settings`, `DELETE /admin/galleries/:albumId/shares/:shareId` — all audit-logged |

> **Security & Storage Note:** Private customer uploads and AI-generated designs are served strictly through authenticated backend routes from `MEMENTO_PRIVATE_UPLOAD_DIR`. S3-compatible private bucket + presigned URLs remain pending approved storage credentials (`@aws-sdk/client-s3`). Public publishing requires explicit `PUBLISHED` + `rightsCleared` flags set by staff.

## 3. Feedback, Reviews, Moderation & Testimonials

| # | Requirement | Status | Implementation Notes |
|---|---|---|---|
| 1 | Star ratings (1–5) | Implemented and verified | Zod + PostgreSQL `CHECK (rating BETWEEN 1 AND 5)` |
| 2 | Written feedback | Implemented and verified | `POST /api/v1/feedback` + customer history (`GET /api/v1/me/feedback`) |
| 3 | Product reviews | Implemented and verified | `POST /api/v1/reviews/product/:productId` + Admin moderation |
| 4 | Photography service reviews | Implemented and verified | `POST /api/v1/reviews/service/:serviceSlug` + Admin moderation |
| 5 | Optional photo attachments | Implemented and verified | Server-validated `customerUpload` (`review_attachment`, JPEG/PNG/WebP, max 8 MB), stored privately |
| 6 | Suggestions | Implemented and verified | `kind: "SUGGESTION"` persisted & filterable in Admin moderation |
| 7 | Complaints | Implemented and verified | `kind: "COMPLAINT"` kept private, linked to support workflow |

| Moderation Action | Status | Implementation |
|---|---|---|
| Approve | Implemented and verified | `POST /admin/feedback/:id/moderate` (`APPROVED`) + `POST /admin/reviews/:kind/:id/moderate` (`APPROVE`); idempotently awards `EARN_REVIEW` coins once (`review-earn:*`) |
| Reject | Implemented and verified | Excluded from `/testimonials` and public listings |
| Hide | Implemented and verified | Removes previously approved review/testimonial from public views & counts |
| Official business response | Implemented and verified | Custom editable `Official studio response` input added in Admin `FeedbackModerationModule` (`admin-cms-modules.tsx`) |

## 4. Remaining Limitations & Dependencies
- **Admin Gallery UI form:** Backend endpoints for grants, share-link revocation, and album settings (`allowDownloads`/`visibility`/`status`) are live and audit-logged; a dedicated Admin album-grant UI panel can be added directly into `admin-modules.tsx` if required beyond API management.
- **S3 private object storage:** Pending B2World bucket/IAM credentials (`@aws-sdk/client-s3`).
- **Live Email/WhatsApp notifications (`D13`):** Gallery availability and review moderation alerts remain queued honestly in `NotificationDelivery` until provider credentials are supplied.
- **RBAC conflict (`settings.restricted`):** Kept intact pending B2World sign-off.
