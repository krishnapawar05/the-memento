# THE MEMENTO — PRD Section 2 Imagery Implementation & Verification Report

Audit completed against the live Railway deployment (`https://the-memento.up.railway.app`) and the local workspace (`apps/web/public/images/` — **175 WebP files**, **83 unique stems**, **7.08 MB total**, **0 duplicate files**).

---

## 1. PRD §2 Mandatory Imagery Checklist (10 / 10 Requirements)

| # | PRD Requirement | Status | Page / Component | Asset Location (`apps/web/public/images/`) | Source & Rights | Visual Verification | Remaining Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Professional wedding photography | **Implemented & Verified** *(preview)* | `/photography`, `/photography/weddings`, `/portfolio`, `/gallery` | `wedding-{480,768}.webp` | Original ImageGen asset (see [`phase-01.md`](phase-01.md#image-provenance)) | Crisp, natural light, no watermark, 0 distortion | Replace/approve with final B2World portfolio shoots (`D04`, `D08`) |
| 2 | Pre-wedding & couple photography | **Implemented & Verified** *(preview)* | `/photography`, `/portfolio`, `/gallery` | `pre-wedding-{480,768}.webp`, `engagement-{480,768}.webp`, `couple-{480,768}.webp` | Original ImageGen assets (see [`phase-02.md`](phase-02.md#image-provenance)) | Authentic warm editorial lighting, proper framing | Final B2World shoots pending |
| 3 | Family & baby photography | **Implemented & Verified** *(preview)* | `/photography`, `/portfolio`, `/gallery` | `family-{480,768}.webp`, `baby-{480,768}.webp`, `maternity-{480,768}.webp`, `birthday-{480,768}.webp` | Original ImageGen assets | Clean subjects, natural skin tones, no cropping defects | Final B2World shoots pending |
| 4 | Professional portrait photography | **Implemented & Verified** *(preview)* | `/photography`, `/portfolio`, `/gallery` | `portrait-{480,768}.webp`, `fashion-{480,768}.webp`, `corporate-{480,768}.webp` | Original ImageGen assets | Balanced editorial composition, proper aspect ratios | Final B2World shoots pending |
| 5 | Realistic photo frames & albums | **Implemented & Verified** *(preview)* | `/` (hero + collections + 10 products), `/shop`, `/shop/products/*` | `catalog-0-{0..5}-{240,480}.webp`, `catalog-1-{0..5}-{240,480}.webp`, `frame-*`, `album-*`, `banner0-*`, `banner1-*` | Original generated product photography | Visually distinct oak/brass/noir/floating frames & linen/velvet/boxed albums | Approve final manufacturing product photos (`D05`) |
| 6 | Canvas prints & wall art | **Implemented & Verified** *(preview)* | `/` (collections + 10 products), `/shop` | `catalog-2-{0..5}-{240,480}.webp`, `catalog-5-{0..5}-{240,480}.webp`, `canvas-*` | Original generated product photography | Realistic stretched canvas texture, triptych & framed poster lighting | Approve final manufacturing photos |
| 7 | Personalised mugs & gifts | **Implemented & Verified** *(preview)* | `/` (collections + 20 products), `/shop`, hero slide 3 | `catalog-3-{0..5}-*`, `catalog-4-{0..5}-*`, `catalog-9-{0..5}-*`, `mug-*`, `banner2-*` | Original generated product photography | Distinct ceramic/campfire mugs, cushions, keyring, night light & puzzle | Calendar mockups (`catalog-7-{0..4}`) print `"2025"` — refresh before launch |
| 8 | Wedding invitations & photo gifts | **Implemented & Verified locally** *(pending deploy)* | `/#bulk` (`Bulk` component in `apps/web/src/features/home/bulk.tsx`) | `invitation-{480,768,1200}.webp` | Original generated editorial image (wax-sealed invite + portrait) | Verified locally via contact sheet; live Railway served old `studio-768.webp` (`404` for `invitation-768.webp`) until pushed | Commit & redeploy to Railway |
| 9 | Studio photography setups | **Implemented & Verified locally** *(pending deploy)* | `/about` (`AboutPage` in `apps/web/src/features/photography/about.tsx`) | `portrait-studio-{480,768,1200}.webp`, `studio-{480,768,1200,1536}.webp` | Original generated studio scene (camera, tripod, backdrop, softbox) | Verified locally via contact sheet; live Railway served old `studio-768.webp` (`404` for `portrait-studio-768.webp`) until pushed | Replace with actual B2World premises photo when available (`D04`) |
| 10 | Product mockups with realistic lighting & textures | **Implemented & Verified** *(preview)* | All 50 products on `/`, `/shop`, `/shop/products/*` | `catalog-{0..9}-{0..4}-{240,480}.webp` (50 products) + `catalog-{0..9}-5-{240,480}.webp` (10 covers) | Original generated product photography (no Photojaanic copying) | Visually inspected all 50 items via high-res contact sheets; warm ivory daylight, genuine materials & shadows | Final SKU photography sign-off (`D05`) |

> **Homepage rule compliance:** The homepage (`/`) remains strictly **product-first** (3 product/gift hero slides, 10 product collection bubbles, 50 products, bulk wedding quote card, compact AI Studio banner, links row to photography pages). No photography service gallery clutters the homepage.

---

## 2. 50-Product Catalogue Verification

- **Total products audited:** **50 / 50** across 10 collections (`photo-frames`, `photo-albums`, `canvas-prints`, `photo-mugs`, `photo-cushions`, `wall-art`, `collage-frames`, `calendars`, `photo-books`, `personalised-gifts`).
- **Unique product image stems:** **50 / 50** (`catalog-0-0` through `catalog-9-4`), plus **10 / 10** unique category cover stems (`catalog-0-5` through `catalog-9-5`).
- **File integrity:** All **175** WebP files decoded cleanly (`sharp`), **0 duplicate file hashes**, all 60 `catalog-*` stems have exact square `240×240` + `480×480` WebP variants under 150 KB.
- **Note on mock-up sample dates:** Calendar product mockups (`catalog-7-0` to `catalog-7-4` and `catalog-7-5`) display `"2025"` printed on sample calendar sheets. Refresh to evergreen or current-year templates before live commercial launch.
- **Note on shared subject photo across distinct mockups:** Three sample portraits appear printed on two different physical products (e.g. family photo on `#1 The Portrait Frame` and `#21 Woven Photo Cushion`). Each physical product mockup itself is distinct and original.

---

## 3. Hero Slider Verification

| Slide | Theme | Asset | Alt Text | Priority & Loading |
| --- | --- | --- | --- | --- |
| 1 | Personalised photo frames | `banner0-{480,900,1500}.webp` | `"Oak frames and prints with family and wedding photographs"` | `fetchPriority="high"`, `decoding="async"`, eager |
| 2 | Wedding photo albums | `banner1-{480,900,1500}.webp` | `"Lay-flat Indian wedding album with prints and wrapped keepsakes"` | `fetchPriority="high"`, `decoding="async"`, eager |
| 3 | Bulk wedding & return gifts | `banner2-{480,900,1500}.webp` | `"Photo mugs, framed keepsakes and ribbon-wrapped wedding gifts"` | `fetchPriority="high"`, `decoding="async"`, eager |

All 3 slides are product-focused, use `2:1` aspect ratio (`1500×750`), support swipe/keyboard/pause controls, and respect `prefers-reduced-motion: reduce`.

---

## 4. Issues Identified & Fixed

1. **Missing static `Cache-Control` headers (`apps/api/src/server.ts`):**
   - Previously Express returned `Cache-Control: public, max-age=0` on every WebP image and hashed Vite bundle.
   - **Fixed:** `/assets/*` now sends `public, max-age=31536000, immutable`; `/images/*` and `/favicon.svg` send `public, max-age=604800, stale-while-revalidate=86400`; HTML responses send `no-cache`.
2. **Mobile hero control pill overlapping photo (`apps/web/src/styles/store.css`):**
   - At `360 px`, `.slide-control` overlapped the smaller wooden frame and scattered prints in Slide 1.
   - **Fixed:** On `<= 700 px`, `.slide-control` now sits cleanly centred beneath the `2:1` hero image with full `40×40 px` touch targets and zero overlap over the photograph.
3. **Tablet hero horizontal cropping (`apps/web/src/styles/store.css`):**
   - At `768 px`, `.banner-art { min-height: 310px }` cropped ~32% off the horizontal edges of `2:1` banners (`417×310`).
   - **Fixed:** Reduced `min-height` to `245px` across `701–900 px` to preserve full product composition while balancing card height.
4. **Hero `decoding="async"` (`apps/web/src/features/home/banner.tsx`):**
   - Added explicit `decoding="async"` alongside `fetchPriority="high"` and `width`/`height`.
5. **Uncommitted local assets not yet live on Railway:**
   - `invitation-{480,768,1200}.webp` (used by `/#bulk`) and `portrait-studio-{480,768,1200}.webp` (used by `/about`) returned **`404`** on live Railway because those local changes had not been committed and pushed yet.

---

## 5. Responsive Verification Matrix

Audited in Chromium via Playwright across **13 live routes** (`/`, `/photography`, `/photography/weddings`, `/portfolio`, `/gallery`, `/about`, `/shop`, `/shop/products/portrait-frame`, `/shop/products/signature-print-box`, `/studio`, `/offers`, `/rewards`, `/contact`) and all **8 mandatory PRD viewports**:

| Viewport | Horizontal Overflow | Distorted Images | Card Count (`/`) | Banner Aspect Notes |
| --- | --- | --- | --- | --- |
| `360 px` | None | `0` | `50` | Fixed pill overlap below image |
| `390 px` | None | `0` | `50` | Clean `2:1` hero + 2-col product grid |
| `430 px` | None | `0` | `50` | Clean `2:1` hero + 2-col product grid |
| `768 px` | None | `0` | `50` | Fixed tablet crop (`min-height: 245px`) |
| `1024 px` | None | `0` | `50` | 3-col product grid, 5-col category row |
| `1366 px` | None | `0` | `50` | 5-col product grid, 10-col category row |
| `1440 px` | None | `0` | `50` | Full desktop layout verified via screenshot |
| `1600 px` | None | `0` | `50` | Full desktop layout verified, 0 clipping |

- **Broken images on full scroll of all 13 live routes:** **`0`** (all HTTP image requests returned `200`, except the 2 uncommitted local-only assets listed above until deployed).
- **Missing `alt` attributes / missing `width`+`height`:** **`0`**.
- **Note on homepage `alt=""`:** Product/category card images inside links containing the visible heading (`<h3>{item.name}</h3>`) intentionally use `alt=""` to prevent duplicate screen-reader announcements; standalone images (hero slides, bulk invitation, studio setup, photography cards, gallery, shop detail) all use descriptive `alt` text.

---

## 6. Remaining Asset & Licensing Items Before Production

1. Commit and redeploy the pending local assets (`invitation-*`, `portrait-studio-*`) and this audit's caching/CSS fixes to Railway.
2. Obtain B2World sign-off or real photography replacements for preview-generated imagery (`D04`, `D05`, `D08`), including real studio premises photos and team portraits on `/about`.
3. Refresh sample calendar mockups (`catalog-7-*`) to remove printed `"2025"` labels.
4. Provide real approved video assets (MP4/WebM with captions) for the public gallery video section if required.
5. Migrate private customer uploads and AI Studio designs from local disk/Volume to S3-compatible private object storage before multi-replica scaling.
