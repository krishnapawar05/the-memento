# Phase 01 | Customer experience foundation

Scope assigned by B2World's Phase 01 prompt. This milestone implements the storefront preview and the approved React/Vite and Node.js/Express workspace. The earlier roadmap also proposed identity and database work. Those capabilities are pending a separate implementation assignment.

| Area | Files and behaviour |
| --- | --- |
| Workspace | [Root scripts](../package.json), lockfile, per-app TypeScript and Vite configuration |
| Frontend shell | [App routes](../apps/web/src/app/app.tsx), [header](../apps/web/src/app/header.tsx), [footer](../apps/web/src/app/footer.tsx) and [pending route registry](../apps/web/src/app/navigation.ts) |
| Visual and component system | [Semantic tokens and shared CSS](../apps/web/src/styles/index.css), [shadcn/ui configuration](../apps/web/components.json), [UI primitives](../apps/web/src/components/ui) and [shared components](../apps/web/src/components/shared). Playfair Display and Inter are served locally. |
| Homepage | [Home sections](../apps/web/src/features/home/home-page.tsx), [typed editorial fixtures](../apps/web/src/features/home/content.ts) and [responsive WebP assets](../apps/web/public/images) |
| Backend | [Express server](../apps/api/src/server.ts) serving liveness and the built site. Use local Vite proxy for development and same-origin Express serving for built previews. |
| Verification | [Browser and API script](../scripts/verify-phase01.mjs) |

Search filters the sample product/service cards. The gallery opens sample images in a keyboard-accessible dialog. The newsletter validates email locally and explains that subscriptions are pending, with no data persisted or sent. Known future destinations use an explicit pending view and unrecognised routes show a page-unavailable state. The built preview sends a no-index response header.

## Verification

Checks passed on the built Express-served preview.

| Check | Result |
| --- | --- |
| Strict TypeScript, ESLint and production builds | Passed for the workspace |
| Homepage, shared shell and pending destination | Passed at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px in Chromium |
| Layout and interactions | No horizontal overflow, clipped or overlapping controls in the checked layouts. Mobile drawer focus trap/return, desktop menu keyboard controls, search and no results, preview lightbox, pending navigation and newsletter validation passed. |
| Accessibility | Automated axe WCAG A/AA checks passed on the homepage and pending destination at every width and on sampled drawer and search states. This is scoped automated evidence, alongside the scripted keyboard checks. |
| Backend and asset serving | Liveness JSON, unknown API 404 and missing image 404 passed. Every homepage image decoded at every width. Responsive WebP, hero fetch priority and offscreen lazy-loading verified. |
| Visual inspection | Reviewed the 390 and 1440 px screenshots and adjusted the portrait image crop. |

Run `npm run build` before `npm run test:phase01`. The [browser and API script](../scripts/verify-phase01.mjs) writes screenshots and a JSON matrix under `artifacts/phase-01/`. Measured performance on a production host remains pending.

## Pending inputs and integrations

- Supply approved brand assets, business contact details, catalogue and prices, campaign content, customer testimonials/consent and approved policies. The preview uses an editorial wordmark, original generated development imagery and clearly labelled sample products. No production price, customer quote or address is fabricated.
- Provision the newsletter provider, sender identity and consent policy before enabling sign-up. Provider credentials are unnecessary for the current local preview. Photography booking, catalogue, accounts, wishlist, cart, payments, rewards, AI provider and database-backed admin features remain pending.
- This phase establishes the application boundary and liveness contract. PostgreSQL/Prisma, server sessions and append-only administrative audit are pending authorised database/identity work. There are no administrative mutations. Production hosting and the public rendering/publishing strategy remain open.
- No production deployment was made.

## Image provenance

The original preview images were generated with the built-in ImageGen tool. The portrait and product sheets were cropped into individual assets. Images are encoded as local WebP variants, with high priority for the hero and lazy loading below the fold.

| Output stems in `apps/web/public/images/` | Final generation prompt |
| --- | --- |
| `hero` | Create one 3:2 landscape ultra-real editorial wedding photograph for THE MEMENTO luxury photography website hero, image only with no words. A candid young adult South Asian newlywed couple in understated ivory and champagne Indian wedding attire walk together in a historic sandstone colonnade at golden hour, mid-distance three-quarter full figure, closeness and joyful natural expression, fine embroidery and veil. Background arches, one deep shadow and warm rays, palette tan and antique gold, candid luxury wedding photography with realistic skin, subtle film grain, elegant shallow depth, composition couple center-right with faces in center half and safe crop margins. No watermark or design overlay. |
| `wedding`, `family`, `portrait`, `couple` | Create a photographic contact sheet exactly 2 columns and 2 rows of equally sized independently composed photographic editorial images, zero gutters, hard straight seams, each subject centered in its cell so we can crop via code. Top left candid South Asian bride and groom seated beneath marigolds at an elegant courtyard wedding, warm backlight. Top right candid parents and small child playing in pale meadow, laughing. Bottom left editorial studio portrait of a South Asian woman with simple cream suit against deep taupe setting, softly lit. Bottom right intimate candid couple on a shaded veranda, muted olive and golden palette. Luxury photography studio, authentic details, rich natural light. Absolutely no text or borders. |
| `frame`, `album`, `canvas`, `mug` | Create one precisely tiled 2 by 2 photographic contact sheet of four different luxury personalised photo keepsakes, no gutters, each panel exactly a quarter, product centered with negative margins in each panel, independently composed and photographed. Top left wooden standing photo frame with monochrome couple image on an ivory table. Top right open linen photo album with wedding pictures and tactile pages. Bottom left canvas wall art displaying soft golden landscape with couple silhouetted hanging on limewash wall. Bottom right ivory ceramic mug with a small photographic image printed on it, on beige platform. Quiet daylight, genuine tactile materials, premium art direction, warm ivory and taupe with natural shadows. No text, branding, seams or watermark. |
| `studio` | Create one wide editorial product photograph, filmic warm highlights and deep dark brown shadows, for a premium personalised gift creative studio. Overhead close-up across a charcoal textured studio desk, scattered black-and-white photo prints, layers of soft ivory matte paper and the corner of a beautiful linen wedding album; one large striking gold-tinged portrait print in the middle with warm studio side light. Tangible handcrafted object textures. No UI, no letters, no words, no watermark. Use framing that works as a horizontal feature website image. |
