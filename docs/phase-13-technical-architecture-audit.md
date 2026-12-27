# THE MEMENTO — Phase 13 Technical Architecture Audit & Compliance Report

**Date:** 2026-12-28  
**PRD Source:** Section 13 — Technical Architecture  
**Architecture Style:** Modular monolith (`apps/web` + `apps/api`) in npm workspaces, Railway-ready single-service deployment  
**Source of Truth:** `package.json`, `apps/web/package.json`, `apps/api/package.json`, `apps/api/prisma/schema.prisma`, `railway.json`

---

## 1. Executive Stack Compliance Matrix

| Layer | PRD Requirement | Implemented Technology & Version | Status (PRD §25) | Evidence / Key Files |
|---|---|---|---|---|
| **Frontend** | React | React `^19.2.0`, React DOM `^19.2.0`, React Router `^7.10.0`, Vite `^7.2.2` | **Compliant and Verified** | `apps/web/package.json`, `apps/web/src/app/app.tsx` (lazy route splitting + `ErrorBoundary`) |
| **Language** | TypeScript | TypeScript `^5.9.3` (strict, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, **0** `any` usages) | **Compliant and Verified** | `apps/web/tsconfig.json`, `apps/api/tsconfig.json` |
| **Styling** | Tailwind CSS | Tailwind CSS `^4.1.17` + `@tailwindcss/vite` with exact 5-colour palette tokens & Playfair Display / Inter self-hosted variable fonts | **Compliant and Verified** | `apps/web/src/styles/index.css`, `@fontsource-variable/*` |
| **UI Components** | shadcn/ui | `components.json` (`style: "new-york"`), Radix Dialog/Dropdown/Slot, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` | **Compliant and Verified** | `apps/web/components.json`, `apps/web/src/components/ui/{button,dialog,dropdown,forms}.tsx` |
| **Backend** | Node.js / Express.js | Node.js `>=22.12`, Express.js `^5.1.0`, `helmet ^8.1.0`, `zod ^3.25.76`, `sharp ^0.34.5`, PII-free request logging, background jobs | **Compliant and Verified** | `apps/api/src/server.ts`, `apps/api/src/jobs/maintenance.ts`, 15 domain modules |
| **Database** | PostgreSQL | PostgreSQL (relational, constraints, indexes, `Serializable` transactions for wallets/orders/bookings) | **Compliant and Verified** | `apps/api/prisma/schema.prisma` (**75 models**, **12 migrations**) |
| **ORM** | Prisma | Prisma `^6.19.0` / `@prisma/client ^6.19.0`, `globalThis` singleton reuse | **Compliant and Verified** | `apps/api/src/db.ts`, `apps/api/prisma/migrations/` |
| **Authentication** | Secure session-based | Server-side DB sessions, `scrypt` password hashing, `HttpOnly` + `SameSite=Lax` + prod `Secure` cookies, CSRF double-submit + origin validation, rate limiting, no auth tokens in `localStorage` | **Compliant and Verified** | `apps/api/src/modules/auth/security.ts`, `apps/api/src/modules/auth/router.ts` |
| **RBAC** | Customer, Admin, Super Admin | DB-backed roles & granular permissions, server-side `requireAuth`/`requirePermission`, append-only audit log | **Compliant and Verified** *(conflict note retained for `settings.restricted`)* | `apps/api/src/modules/access/`, `apps/api/src/modules/audit/` |
| **Image Storage** | S3-compatible cloud storage | Shared path-safe storage helper (`apps/api/src/lib/storage.ts`); persists to `MEMENTO_PRIVATE_UPLOAD_DIR` (Railway Volume) until S3 SDK adapter & credentials are provisioned | **Partially Implemented** *(S3 credentials & `@aws-sdk/client-s3` pending)* | `apps/api/src/lib/storage.ts`, `apps/api/src/config/env.ts` |
| **Payments** | Razorpay or approved gateway | Official HMAC SHA-256 signature verification, webhook deduplication, server-side payment fetch, COD surcharge (`₹10–₹15`), refund records, never stores card details | **Compliant but Awaiting Configuration** *(Decision `D07`)* | `apps/api/src/modules/commerce/razorpay.ts`, `webhook-router.ts` |
| **AI Generation** | Approved image-generation API | Real `sharp` local edits (`crop_resize`, `enhance`, `denoise`, `background_removal`, `background_replacement`, collage) + OpenAI `images/edits` multipart adapter | **Compliant but Awaiting Configuration** *(Decision `D10`)* | `apps/api/src/modules/studio/provider.ts`, `router.ts` |
| **Notifications** | Email and WhatsApp | Template engine, `NotificationDelivery` outbox, idempotency keys, marketing consent enforcement (`SKIPPED_NO_CONSENT`), honest `PENDING_PROVIDER` queue | **Partially Implemented** *(live HTTP dispatch & credentials pending — `D13`)* | `apps/api/src/modules/notifications/service.ts`, `templates.ts` |
| **Analytics** | GA4 + internal analytics | Consent-safe GA4 loader (`initGa4()`, `trackEcommerceEventOnce()`, PII stripping, conditional CSP allowlist) + **9-module internal PostgreSQL analytics API** with zero PII + CSV export | **Internal: Compliant and Verified; GA4: Compliant but Awaiting Configuration** *(`D14`)* | `apps/web/src/lib/analytics.ts`, `apps/api/src/modules/analytics/router.ts` |
| **Deployment** | Approved cloud hosting | Railway (`railway.json`, `trust proxy`, graceful `SIGTERM`/`SIGINT`, `railway-predeploy.mjs --if-railway`, health checks `/health/live` & `/health/ready`, maintenance scheduler) | **Compliant and Verified** | `railway.json`, `scripts/railway-predeploy.mjs`, `apps/api/src/server.ts` |

---

## 2. Architectural Improvements Implemented in Phase 13

1. **React `ErrorBoundary`** ([error-boundary.tsx](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/web/src/components/shared/error-boundary.tsx)): Wrapped `<Suspense>` routes inside [app.tsx](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/web/src/app/app.tsx) with a themed fallback (no stack traces leaked, retry + return home actions).
2. **GA4 Loader & Ecommerce Deduplication** ([analytics.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/web/src/lib/analytics.ts)): Added `initGa4()` (official `gtag.js` loader, gated on valid `G-*` measurement ID, `anonymize_ip: true`, `send_page_view: false`) and `trackEcommerceEventOnce(name, dedupeKey, params)` to prevent duplicate conversion events while stripping PII keys.
3. **Centralised Typed Environment Configuration** ([env.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/config/env.ts)): Added `getRuntimeEnvironment()` & `hasS3Credentials()` so runtime integration status is strictly typed and logged once at startup without ever exposing secrets.
4. **Shared Private Storage Abstraction** ([storage.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/lib/storage.ts)): Consolidated duplicated `privateUploadRoot()` / `safeFilePath()` helpers from `catalogue/customer-router.ts` and `studio/router.ts` into a single path-traversal-safe module prepared for future S3/R2 adapter cutover.
5. **Prisma Client Singleton Reuse** ([db.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/db.ts)): Applied `globalThis` singleton reuse outside production to prevent dev hot-reload connection exhaustion.
6. **PII-Free API Request Logging** ([server.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/server.ts)): Added lightweight request logging (`METHOD PATH STATUS DURATIONms`) for `/api/*` excluding health probes, query strings, bodies, headers, and cookies (quiet during `NODE_ENV=test`).
7. **Background Maintenance Job Runner** ([maintenance.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/jobs/maintenance.ts)): Added restart-safe, idempotent maintenance passes (30-minute game session expiry, FEFO coin expiry via `Serializable` transactions, honest notification queue processing), `startMaintenanceScheduler()` stopped cleanly on `SIGTERM`/`SIGINT`, and operational trigger `POST /api/v1/admin/jobs/run-maintenance` (`settings.operational` + CSRF).
8. **Conditional GA4 CSP Allowlist & `.env.example` Update** ([server.ts](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/apps/api/src/server.ts), [.env.example](file:///c:/Users/Krishna%20Pawar/Desktop/B2World/Project%20-%202/.env.example)): Automatically allows `googletagmanager.com` / `google-analytics.com` inside `helmet` CSP only when a valid `VITE_GA4_MEASUREMENT_ID` is configured; documented `S3_*` and `MEMENTO_DISABLE_JOBS` / `MEMENTO_MAINTENANCE_INTERVAL_MS` placeholders.

---

## 3. Code Hygiene & Security Checks
- **`any` usage:** `0` occurrences across `apps/api/src` and `apps/web/src`.
- **`localStorage` / `sessionStorage`:** Only `features/commerce/api.ts` stores the non-sensitive **guest shopping cart** items (`variantId`, `quantity`, `productSlug`, `productName`, `variantLabel`). Zero auth tokens, cookies, roles, or secrets are stored in browser storage.
- **Security headers & CSP:** `helmet` configured in `apps/api/src/server.ts` with `x-powered-by` disabled, strict `objectSrc: 'none'`, `scriptSrc: 'self'`, HSTS enabled in production.
- **Note on CSP when GA4 is enabled:** When B2World supplies a live `VITE_GA4_MEASUREMENT_ID`, allow `https://www.googletagmanager.com` in `scriptSrc` and `https://*.google-analytics.com` in `connectSrc` inside `helmet` CSP so GA4 scripts are not blocked by CSP.

---

## 4. Pending External Dependencies & Approvals
1. **S3-compatible object storage** — Bucket, region/endpoint, IAM credentials, and `@aws-sdk/client-s3` installation before moving to multi-replica hosting.
2. **Razorpay (`D07`)** — Test/live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
3. **OpenAI / AI image generation (`D10`)** — Approved provider account & `OPENAI_API_KEY`.
4. **Email & WhatsApp (`D13`)** — Approved provider credentials + live HTTP dispatch verification against approved test recipients.
5. **GA4 (`D14`)** — Approved `VITE_GA4_MEASUREMENT_ID` + CSP allowlist update.
6. **RBAC conflict sign-off** — `SUPER_ADMIN_ONLY_PERMISSIONS` (`settings.restricted`) and append-only audit logs remain enforced pending B2World sign-off.
7. **Redis / WAF distributed rate limiting** — Recommended when scaling beyond a single Node.js replica.
