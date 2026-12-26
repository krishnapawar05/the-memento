# Phase 07 | AI Product Studio

Preserves Phases 01–06 design system, navigation, photography, auth/RBAC/audit, catalogue/customisation, commerce/payments and photography booking.

## Implemented features

| Area | Implementation |
| --- | --- |
| Studio workspace | [Studio page](../apps/web/src/features/studio/studio-page.tsx) (`/studio`) & [studio.css](../apps/web/src/styles/studio.css): multi-column desktop workspace (controls, preview canvas, product options) that stacks logically on tablet/mobile. Includes all 12 PRD product types, photo upload, consent confirmation, prompt box with all 5 PRD example prompts, style selector, preset templates, operation picker, local editing controls (brightness, contrast, saturation, rotate 90°, overlay caption), live quota readout, print-quality box, download preview, generation history, and Add design to bag. |
| AI provider & local editing | [Provider adapter](../apps/api/src/modules/studio/provider.ts) & [shared constants](../apps/api/src/modules/studio/shared.ts): real local `sharp` processing for `crop_resize` and `enhance` (works offline with no API key required). External AI operations (`text_to_image`, `image_to_image`, `background_removal`, `background_replacement`) integrate with the official OpenAI Images API using env-only `OPENAI_API_KEY` and request timeouts (`AbortSignal.timeout`). When unconfigured, the API honestly returns `503 AI_PROVIDER_NOT_CONFIGURED` and records the failed request — **never returning random or fake images**. |
| Security, safety & quotas | [Studio router](../apps/api/src/modules/studio/router.ts): requires authentication & CSRF, enforces photo-processing consent when an upload is attached, screens prompts with content-safety rules, enforces per-user (`maxPerUserDay`) and global (`maxGlobalDay`) daily quotas plus rate limiting, supports `Idempotency-Key` replay, and stores generated designs privately outside `apps/web/public/` with owner-only streaming (`GET /api/v1/studio/designs/:id/file` sending `private, no-store` & `nosniff`). |
| Print-quality & shopping integration | Reuses `evaluatePrintQuality` to validate generated design dimensions against selected variant print specs (`PASSED` / `WARNING` / `FAILED`). [Cart & checkout router](../apps/api/src/modules/commerce/cart-checkout-router.ts) accepts `generatedDesignId`, rejects `FAILED` designs (`422 PRINT_CHECK_FAILED`), and freezes `generatedDesignId` + `printFileRef` + dimensions inside `OrderItem.customisationSnapshot`. |
| Admin AI settings | [Management router](../apps/api/src/modules/studio/management-router.ts): RBAC-protected (`studio.configure`, `studio.activity.read`) `GET/PUT /api/v1/admin/studio/settings` and `GET /api/v1/admin/studio/requests` with append-only `AdminActivityLog` recording. |
| Database schema & migration | [Schema](../apps/api/prisma/schema.prisma) & [migration](../apps/api/prisma/migrations/20261225000700_ai_product_studio/migration.sql): `AiStudioConfig`, `AiGenerationRequest`, `GeneratedDesign`, and `CartItem.generatedDesignId` FK. Added `studio.configure` and `studio.activity.read` permissions to [roles.ts](../apps/api/src/modules/auth/roles.ts). |

## Verification

| Check | Result |
| --- | --- |
| `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run build` | Passed (`exit 0`) |
| `npm run db:migrate` (local dev Postgres on port `55483`) | Passed — migration `20261225000700_ai_product_studio` applied |
| `npm run test:phase07` ([verify-phase07.mjs](../scripts/verify-phase07.mjs)) | Passed — config (12 product types, 5 example prompts), consent check (`422`), safety block (`422`), honest `503` without `OPENAI_API_KEY`, real `sharp` enhance & crop/resize, idempotency replay, private ownership (`401`/`404`/`200`), low-res cart block (`422`), `PASSED` design frozen in `OrderItem.customisationSnapshot`, Admin settings + quota enforcement (`429`) + append-only audit, and **`/studio` across all 8 viewports (`360`–`1600 px`)** with axe WCAG A/AA checks |
| Visual spot-check | Reviewed `_studio-1440.png` and `_studio-390.png` under `artifacts/phase-07/` |

## External provider blockers & recommendations

- **OpenAI API key (`D10`):** Set `AI_IMAGE_PROVIDER=openai` and `OPENAI_API_KEY` server-side to enable live `text_to_image`, `image_to_image`, and replacement generation.
- **Specialist background removal:** Dedicated cutout quality (e.g., Remove.bg / Clipdrop) is recommended alongside OpenAI as an approved add-on provider if B2World requires crisp alpha-channel cutouts for mugs/frames.
- **Private storage:** Designs are stored locally outside `apps/web/public/` with owner-only streaming; S3-compatible bucket storage awaits B2World credentials (`docs/integrations.md`).
- **No production deployment was made.**
