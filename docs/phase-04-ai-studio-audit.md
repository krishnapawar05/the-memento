# Phase 04 — AI Product Studio Compliance & Verification Report (PRD §4)

Complete audit and verification of the **AI Product Studio** (`/studio`) against Section 4 of **THE MEMENTO PRD**.

---

## 1. 11 Customer Workflow Steps

| Step | Workflow Step | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Open AI Product Studio (`/studio`) | **Implemented and verified** | Route live; guest-explorable with auth prompt |
| 2 | Select product type (12 PRD categories) | **Implemented and verified** | `STUDIO_PRODUCT_TYPES` mapped to published catalogue products |
| 3 | Upload photograph(s) when required | **Implemented and verified** | Drag-and-drop + multi-file (up to 4) via private `POST /api/v1/uploads` |
| 4 | Enter custom text prompt | **Implemented and verified** | 500-char textarea, safety filter, clear button, 5 PRD example chips |
| 5 | Select preferred design / style / template | **Implemented and verified** | 9 PRD styles + 7 PRD templates loaded from `GET /api/v1/studio/config` |
| 6 | Click Generate / Regenerate | **Implemented and verified** | `POST /api/v1/studio/generate` with `Idempotency-Key`, CSRF, daily quotas |
| 7 | Integrated AI / local `sharp` generates visual design | **Awaiting external credentials or approval** *(for external AI)* / **Implemented and verified** *(for local `sharp`)* | Local `sharp` ops active; OpenAI `generations` + `edits` wired and honestly gated `503` without `OPENAI_API_KEY` |
| 8 | Preview, compare & edit result | **Implemented and verified** | Original vs generated toggle, 150% zoom, rotate, aspect ratio, crop zoom, denoise, brightness/contrast/saturation, backdrop hex/presets |
| 9 | Select size, material & quantity | **Implemented and verified** | Live variants/pricing loaded from `/api/v1/products/:slug`; print check revalidated via `POST /api/v1/studio/designs/:id/validate` |
| 10 | Add validated design to cart | **Implemented and verified** | Blocked when `printCheckStatus === "FAILED"`; stores `generatedDesignId` snapshot |
| 11 | Complete payment & place order | **Implemented and verified** *(COD)* / **Awaiting credentials** *(Razorpay `D07`)* | Immutable order snapshot + `order_placed_admin` notification triggered |

---

## 2. 12 Supported Product Categories

All 12 PRD §4 categories are mapped to live published products from PostgreSQL (`GET /api/v1/products/:slug`):
1. Personalised photo frames (`portrait-frame`)
2. Wedding photo albums (`heirloom-album`)
3. Canvas wall art (`gallery-canvas`)
4. Couple photo gifts (`anniversary-keepsake-set`)
5. Birthday photo gifts (`birthday-memory-frame`)
6. Photo mugs (`everyday-mug`)
7. Photo cushions (`woven-photo-cushion`)
8. Customised posters (`archival-poster-print`)
9. Collage frames (`collage-story-frame`)
10. Personalised calendars (`desk-keepsake-calendar`)
11. Custom photo books (`linen-story-book`)
12. Anniversary gifts (`anniversary-keepsake-set`)

---

## 3. 5 PRD Example Prompts

All 5 exact prompts from PRD §4 are rendered as clickable chips in `/studio`:
1. `"Create a premium wedding photo frame with an elegant golden border."`
2. `"Convert this couple photograph into a cinematic romantic poster."`
3. `"Create a luxury birthday collage using my uploaded pictures."`
4. `"Design a minimalistic family photo canvas."`
5. `"Create a vintage-style personalised photo album cover."`

---

## 4. All 13 Required AI Features

| # | Feature | Status | Implementation | Remaining Blocker / Honesty Note |
| --- | --- | --- | --- | --- |
| 01 | Text-to-image generation | **Awaiting external credentials or approval** | `generateWithOpenAi()` (`images/generations`) | Requires `AI_IMAGE_PROVIDER=openai` + `OPENAI_API_KEY` (`D10`); returns honest `503` |
| 02 | Image-to-image generation | **Awaiting external credentials or approval** | `generateWithOpenAi()` (`images/edits` multipart) | Requires `OPENAI_API_KEY` (`D10`); returns honest `503` |
| 03 | Photo enhancement | **Implemented and verified** | Local `sharp`: brightness, contrast, saturation, sharpen, **median denoise** | Ordinary image enhancement clearly distinguished from neural AI upscaling |
| 04 | Background removal | **Implemented and verified** *(local alpha)* | Corner-sampled chroma/backdrop alpha cutout → transparent PNG (`local_sharp_alpha`) | Ideal for solid/studio backdrops; specialist neural matting awaits provider creds (`D10`) |
| 05 | Background replacement | **Implemented and verified** *(solid/presets)* | Transparent cutout composited over 7 brand presets or custom hex | AI-generated scene backgrounds await `OPENAI_API_KEY` (`D10`) |
| 06 | Cropping & resizing | **Implemented and verified** | Real pixel `extract` (aspect ratio `original`/`1:1`/`4:5`/`3:2`/`16:9`, zoom `1–2.5×`), rotate `90°`, downscale-only resize | Never fakes print readiness by upscaling metadata |
| 07 | Preset templates | **Implemented and verified** | 7 PRD templates in DB (`AiStudioConfig.templates`), Admin-editable via `PUT /admin/studio/settings` | None |
| 08 | Style selection | **Implemented and verified** | All 9 PRD styles (`Premium`, `Minimalistic`, `Vintage`, `Cinematic`, `Romantic`, `Classic`, `Floral`, `Modern`, `Festive`) | None |
| 09 | Generated design preview | **Implemented and verified** | Private canvas, product-specific mockup wrapper, Original/Generated toggle, `150%` zoom, error/retry states | None |
| 10 | Regenerate | **Implemented and verified** | Creates new request & design record preserving previous history; enforces daily quotas | None |
| 11 | Save generated designs | **Implemented and verified** | Persisted in `GeneratedDesign` + accessible in `/studio` history & `/account/gallery` | None |
| 12 | Download preview | **Implemented and verified** | Owner-checked `GET /studio/designs/:id/file?download=1`; prefixes `PREVIEW-ONLY_` when print check != `PASSED` | None |
| 13 | Add generated design to cart | **Implemented and verified** | `POST /cart/items` with `generatedDesignId`; rejects `FAILED` print check (`422 PRINT_CHECK_FAILED`) | None |

*(Bonus implemented: Multi-photo **collage** composition for 2–4 uploaded photographs via `composeCollageLocalSharp`.)*

---

## 5. Security, Quotas, Print-Quality & Integration

- **Private storage & ownership:** Uploads & generated PNGs stored outside `apps/web/public/` via `MEMENTO_PRIVATE_UPLOAD_DIR`, served strictly with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Cross-customer reads return `404`.
- **Server-side keys only:** `OPENAI_API_KEY` read exclusively in `apps/api/src/modules/studio/provider.ts`.
- **Quotas & abuse prevention:** Rate limiter (`12/min`), per-user daily limit (`maxPerUserDay: 10`), global daily limit (`maxGlobalDay: 500`), `Idempotency-Key` replay deduplication, prompt safety regex filter, mandatory photograph consent checkbox.
- **Print-quality validation:** `evaluatePrintQuality()` checks real pixel dimensions vs variant `printWidthPx × printHeightPx` and zoom factor; `POST /api/v1/studio/designs/:id/validate` allows revalidation after changing size/variant; cart and checkout both block `FAILED` designs.
- **Admin settings & audit:** `GET/PUT /api/v1/admin/studio/settings` (including `enabledOps`, `styles`, `templates`, quotas, safety toggle) and `GET /api/v1/admin/studio/requests` with immutable `AdminActivityLog` entries.
- **Cart, Order & Notifications:** Immutable `customisationSnapshot` saved in `OrderItem`; `order_placed_admin` notification queued idempotently on checkout (without exposing private customer photos).
- **Responsive testing:** Verified across **`360`, `390`, `430`, `768`, `1024`, `1366`, `1440`, and `1600 px`** via `npm run test:phase07`.
