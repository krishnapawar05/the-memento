# Phase 02 | Photography services, portfolio and public gallery

This phase preserves the Phase 01 customer shell, homepage and design tokens. Public page data comes from Express and PostgreSQL via Prisma. Development content is opt-in, labelled and suppressed from Phase 02 APIs when `NODE_ENV=production`.

| Area | Implementation |
| --- | --- |
| Photography listing and detail | [Services views](../apps/web/src/features/photography/services.tsx), with all 12 PRD categories, service imagery, package features and pricing, add-ons, related projects and approved-only reviews. The booking entry shows service and package context and states availability. |
| Portfolio | [Portfolio views](../apps/web/src/features/photography/portfolio.tsx), with category filtering, project pages, service links and related public albums. |
| Public gallery | [Gallery views](../apps/web/src/features/photography/gallery.tsx), with category and layout controls, paginated results, responsive WebP, full-screen Radix dialog, keyboard and button navigation, deep links, copy link and WhatsApp share link. An optional native player is available for approved MP4/WebM footage with captions. |
| About | [About view](../apps/web/src/features/photography/about.tsx), with an API-backed brand story, studio information and team area. |
| Data and permissions | [Prisma schema](../apps/api/prisma/schema.prisma), [migrations](../apps/api/prisma/migrations), [public reads](../apps/api/src/modules/photography/public-router.ts), [management routes](../apps/api/src/modules/photography/management-router.ts), [session/permission guard](../apps/api/src/modules/access/staff-session.ts) and [shared audit writer](../apps/api/src/modules/audit/activity.ts). |

## Content and configuration

- Development fixtures come from [the development seed](../apps/api/prisma/seed.ts). The example wedding price is labelled as an example. Approved reviews, team identities, physical studio details and publishable video assets await B2World. No actual customer artwork, approval, team identity or business address is implied by the preview.
- Images use local WebP derivatives and rights metadata for the current preview. Only public, rights-cleared derivatives belong under the web static tree. Private ingestion, signed media delivery and S3 credentials are pending a later phase.
- Administrative calls use server-stored session digests and required permission grants. Session issuance, staff onboarding, password authentication, the Admin UI and moderation workflow remain pending. A deployment must use a least-privilege PostgreSQL runtime role, separate migration role and an exact approved `MEMENTO_ADMIN_ORIGIN`. Grant only `SELECT` and `INSERT` to the audit table as needed and keep the runtime role from owning the audit table or its triggers.
- A booking-information route is available. Booking submission, scheduling, confirmation and payment belong to the booking phase.

## Image provenance

Original preview images were generated with the built-in ImageGen tool, cropped into individual assets, and encoded into 480 px and 768 px WebP variants under [the public image directory](../apps/web/public/images). The page also reuses approved-for-preview Phase 01 assets. Generation prompts follow.

- **Pre-wedding, engagement, birthday and maternity:** Produce one perfectly equal 2x2 photographic contact sheet, no gutters or borders, each quadrant isolated for cropping, faces and subjects well within its central safe area. Top left elegant South Asian pre-wedding couple in earthy modern outfits walking side-by-side through autumn botanical gardens, candid. Top right close gentle hands holding an engagement ring and smiling adults softly in background, golden subtle afternoon. Bottom left child birthday celebration with a family and cake, tasteful peach and ivory home, positive and intimate. Bottom right fully clothed expecting South Asian woman in soft oatmeal flowing dress standing at an airy studio window, caring natural maternity portrait. Premium real documentary photography, muted warm neutrals, candid moments, realistic skin, editorial composition, no text logos or graphics.
- **Baby, fashion, corporate and custom:** Create one exactly 2 by 2 equal documentary photo contact sheet, no visible gutters or borders, four independent realistic photographs that will be cropped individually. Top left newborn safely cradled in parent's hands at home, fully wrapped in ivory cotton, warm sunlight. Top right South Asian model in elegant contemporary embroidered ochre fashion clothing, styled editorial standing against warm clay wall, full head included. Bottom left two professional colleagues in charcoal and ivory in a refined modern workspace, naturally chatting, sophisticated corporate lifestyle photo. Bottom right creative still-life portrait session with hands arranging analogue photographic prints and objects at a quiet studio workspace, sunlight. Muted warm and cream tones, plausible bodies, authentic skin texture, side light. Keep focus on center of each equal cell with safe margins. No text, graphics, watermarks or collage frames.

## Verification

Run the [Phase 02 checks](../scripts/verify-phase02.mjs) against an isolated schema in a local PostgreSQL database after building. Evidence is recorded under `artifacts/phase-02`.

| Verification | Final result |
| --- | --- |
| TypeScript, lint and production builds | Passed |
| PostgreSQL migrations and development seed | Both migrations applied to the dedicated development database and to a fresh verification schema. Labelled fixture seed passed. |
| API and data boundaries | Passed for published data, gallery pagination/categories, approved-only reviews, and exclusion of private, draft and uncleared media records. |
| Management and audit | Passed for missing/wrong scopes, origin and invalid payload rejection, optimistic version checks, staff creation/update/archive, price validation, atomic before/after audit and database rejection of audit updates/deletes. |
| Responsive browser matrix | 53 routes at each of 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px (424 route and viewport combinations). |
| Interaction and accessibility | Gallery layout, pagination, keyboard lightbox navigation, focus return and share links passed. Automated axe checks passed on the eight principal routes at each width and on the sampled full-screen dialogs. Screenshots reviewed at 390 and 1440 px. |
| Phase 01 regression | Existing homepage and shared navigation test suite passed at all eight widths. |

Verification used a local Chromium browser and isolated PostgreSQL schema. No approved video file was supplied for playback verification.
