# Portrait storefront review

PRD §§3, 15 and 20 • customer storefront • development preview only

The previous long square grid mixed category discovery with repeated purchase actions. The new page puts a campaign, image categories, a bulk enquiry and category filters before six distinct shopping sections. Desktop shows four or five products across, tablets three or four and phones two. The filter returns the entire selected category, including items promoted in other sections. White surfaces, charcoal controls, restrained gold accents, Playfair Display branding and Inter interface text preserve the existing identity. No sales or review figures were added.

## Local review captures

| Page | Before desktop | After desktop | Before mobile | After mobile |
| --- | --- | --- | --- | --- |
| home | [View](../artifacts/before-home1440.png) | [View](../artifacts/after-home1440.png) | [View](../artifacts/before-home390.png) | [View](../artifacts/after-home390.png) |
| shop | [View](../artifacts/before-shop1440.png) | [View](../artifacts/after-shop1440.png) | [View](../artifacts/before-shop390.png) | [View](../artifacts/after-shop390.png) |
| detail | [View](../artifacts/before-detail1440.png) | [View](../artifacts/after-detail1440.png) | [View](../artifacts/before-detail390.png) | [View](../artifacts/after-detail390.png) |
| login | [View](../artifacts/before-login1440.png) | [View](../artifacts/after-login1440.png) | [View](../artifacts/before-login390.png) | [View](../artifacts/after-login390.png) |

Screenshots and logs live in the ignored artifacts folder on this workstation. Captures use reduced motion and force lazy images to decode after the timing sample.

## Components and contracts

- apps/web/src/app/{header,footer}.tsx and navigation.ts handle customer navigation and support.
- apps/web/src/features/home/{banner,home-page,storefront}.tsx supply responsive campaigns, category selection, product grouping, video and shopping guidance.
- apps/web/src/features/shop/{components,shop-page,wishlist-page}.tsx and portrait-assets.ts implement listing media and shopping actions. Shared rules live in apps/web/src/styles/campaign.css.
- apps/web/public/images/portraits contains original generated campaign artwork in desktop and mobile sizes and 53 generated preview mockups guided by the existing catalogue imagery. [Inventory by product](portrait-inventory.csv) and [contact sheet](../artifacts/portraits.png). No reference retailer assets used.
- No change to the sitemap routes, Express APIs, database schema, seed data, storage, payment, customer ownership or Admin and Super Admin permissions. The storefront reads existing product flags, prices, stock and variants. Each selected product is removed from the pool for subsequent sections. Existing detail and print assets are preserved.

## Verification

scripts/verify-store-preview.mjs checked each route below in local Chromium at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px. All eight widths passed for each listed route in the completed pass. Tests cover document overflow, visible listing boxes within one pixel of 9:16, image decoding, uncaught exceptions and CSP errors. Protected routes were checked signed out.


- Home, shop, shop prints filter, heirloom album detail, portrait frame customisation with photo and text, studio, offers, cart and checkout.
- Photography, wedding service and booking, portfolio and wedding editorial, public gallery and wedding preview.
- Rewards, games, watch, account, orders, bookings, gallery, coins, wishlist, feedback, FAQ, login, registration, privacy, shipping, terms, refunds, about and contact.

All 55 distinct homepage products resolved through their detail APIs. Preview section sizes were 4, 4, 17, 17, 8 and 5. Slideshow timing, pause, touch swipe, stable heights and guest wishlist routing passed. scripts/verify-phase01.mjs covered homepage and photography accessibility, navigation, search, filters, guest cart, enquiry form and simulated newsletter interactions across the same widths. The newsletter request without CSRF was deliberately rejected. Type checking, lint and production web build passed with a bundle size warning above 500 kB.

Local API tests from phases 03–07 and 11 ran separately against isolated PostgreSQL schemas. Auth, permissions, recovery, audit, catalogue management, wishlist, uploads, print checks, checkout, stock, webhook and refund handling, booking holds, enquiries, studio quotas, private designs, CMS and analytics passed. These were backend checks, not full signed-in browser runs. No live payments, external AI generation, messaging or deployment verified.

## Performance and release notes

A single local 1440 px first navigation measured resource transfer at network idle before forced image loading. It fell from 1,699,470 to 1,479,626 bytes (about 13%). Load event end was 143 ms before and 144 ms after. This is not a field speed benchmark. The 53 portrait files total 1.39 MB at 360 wide, 2.48 MB at 540 and 3.56 MB at 720. Browsers select a responsive WebP size per image with offscreen lazy loading. All 159 files passed the intrinsic 9:16 check.

Some larger derivatives are resized from smaller source panels. These are illustrative previews and require business review against physical merchandise before publication. Doomsday Figure Frame and Marvel Comic Frame use their original supplied photos contained in portrait slots because generation was blocked or visibly flawed. Native portrait reshoots remain pending. Unmapped and live products use the original catalogue asset. Review signed-in journeys on physical devices and confirm approved media before deployment.

## Upper homepage refinement

PRD §§3, 15 and 20 • home only. The ten previous circles cropped busy arrangements. The revised flow keeps the announcement and header, followed by a smaller hero, an open 4:5 category rail, compact event gifting and the existing 9:16 catalogue. Hero controls sit outside the product photo. The category row provides native scrolling, previous and next buttons, an expandable view and keyboard links.

Changes under apps/web/src include features/home/banner.tsx, features/home/storefront.tsx and styles/campaign.css. scripts/verify-phase01.mjs checks category destinations, the expanded layout and the selected filter. No changes to architecture, data, routes, storage, permissions, user accounts, admin or integrations. Existing /banners content overrides slide copy and links. /storefront supplies published groups, covers and ordering. Known preview cover stems use the new assets. Other covers still use the supplied media. No new CMS controls.

### Image manifest

apps/web/public/images/discovery contains 29 WebP files. Generated assets are illustrative and need business review before public release.

- friends-{720,1200,1682} from a new 1682 × 935 oak frame campaign, replacing the vase scene.
- set1 and set2 at 720, 1170 and mobile widths from existing wedding and bulk gift campaigns, reframed for the new layout.
- catalog-0-5 through catalog-9-5 at 256 and 480 pixels from two new studio product sheets. In order these show a frame, wedding album, canvas, mug, cushion, prints, collage, calendar, photo book and night light. No customer uploads used.

### Local Chromium checks

| Homepage width | Tiles | Hero height in CSS pixels | Result |
|---|---|---|---|
| 1440 | 6 | 475 | Pass |
| 390 | 2 | 449 | Pass |
| 360 | 2 | 432 | Pass |
| 430 | 2 | 462 | Pass |
| 768 | 3 | 354 | Pass |
| 1024 | 4 | 358 | Pass |
| 1366 | 5 | 451 | Pass |
| 1600 | 6 | 528 | Pass |

All three slides had the same height at each width. Checked image decoding, page overflow, arrows, expand and collapse, slide rotation, pause, emulated touch swipe, 9:16 listing geometry and 55 detail API responses. Each category page returned the same product slugs as its storefront group. No live publishing or physical-device run. Production web build passed with the existing chunk-size advisory.

[Desktop before](../artifacts/upper-before1440.png) · [Desktop after](../artifacts/upper-after1440.png) · [Mobile before](../artifacts/upper-before390.png) · [Mobile after](../artifacts/upper-after390.png) · [Expanded desktop](../artifacts/categories1440.png) · [Expanded mobile](../artifacts/categories390.png)

[Campaign 1 desktop](../artifacts/hero1-1440.png) · [Mobile](../artifacts/hero1-390.png)

[Campaign 2 desktop](../artifacts/hero2-1440.png) · [Mobile](../artifacts/hero2-390.png)

[Campaign 3 desktop](../artifacts/hero3-1440.png) · [Mobile](../artifacts/hero3-390.png)
