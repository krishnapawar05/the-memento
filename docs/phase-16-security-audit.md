# THE MEMENTO — Phase 16 Security Audit & Compliance Matrix

**Date:** 2026-12-28  
**PRD Source:** Section 16 — Security Requirements (14 Mandatory Controls + OWASP Verification)

> [!IMPORTANT]
> No web application can be claimed "completely immune" to attack. Below are the exact verified controls, static scan results, dependency vulnerabilities, and pending production requirements observed directly in this codebase.

---

## 1. All 14 Mandatory PRD Section 16 Requirements

| # | Requirement | Status | Implementation & Enforcement | Evidence |
|---|---|---|---|---|
| 1 | Secure authentication | **Implemented and Verified** | Email normalisation, dummy-hash timing-safe `verifyPassword`, generic recovery responses, active-account check, Customer-only public registration | `apps/api/src/modules/auth/router.ts`, `test:phase03` |
| 2 | Role-based access control | **Implemented and Verified** | DB-backed `CUSTOMER`, `ADMIN`, `SUPER_ADMIN`, granular `RolePermission`, `SUPER_ADMIN_ONLY_PERMISSIONS` escalation block (`403`) | `apps/api/src/modules/access/`, `test:phase03`, `test:phase12` |
| 3 | Server-side permission checks | **Implemented and Verified** | `requireAuth`, `requirePermission`, `requireCsrf` (**94** CSRF call sites), owner-scoped `userId` queries | `staff-session.ts`, all module routers |
| 4 | Password hashing | **Implemented and Verified** | Node `scrypt` (`N=16384, r=8, p=1`, 64-byte key, 16-byte random salt, `timingSafeEqual`) — zero plaintext passwords | `apps/api/src/modules/auth/security.ts` |
| 5 | Session management | **Implemented and Verified** | PostgreSQL `Session` store (SHA-256 hex digest only), `HttpOnly`, `SameSite=Lax`, prod `Secure`, revocation on logout/reset/deactivate | `security.ts`, `auth/router.ts`, `test:phase03` |
| 6 | Input validation | **Implemented and Verified** | Zod `.strict()` schemas rejecting unexpected fields, bounded lengths/ranges, server-derived prices & totals | All routers + `http/errors.ts` |
| 7 | File upload validation | **Implemented and Verified** | Server-side `sharp` decode, JPEG/PNG/WebP allowlist (no SVG/HTML), `8 MB` cap, dimension limits, SHA-256 digest, safe `path.basename` storage keys | `catalogue/customer-router.ts`, `studio/router.ts`, `lib/storage.ts` |
| 8 | Rate limiting | **Implemented and Verified** | Auth (`register`, `login`, `recovery`, `token`), newsletter, AI generation, video claims; returns `429` | `apps/api/src/modules/auth/rate-limit.ts` *(Redis/WAF recommended for multi-replica prod)* |
| 9 | Secure API endpoints | **Implemented and Verified** | Explicit `select` projections, no stack traces or raw DB errors exposed, `helmet` CSP (`frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`), `Referrer-Policy`, `Permissions-Policy` | `apps/api/src/server.ts`, `http/errors.ts` |
| 10 | Payment verification | **Awaiting External Configuration** *(code verified)* | Raw-body HMAC SHA-256 webhooks, `(provider, eventId)` deduplication, server-side signature & remote payment fetch, COD separation; live keys pending (`D07`) | `commerce/razorpay.ts`, `webhook-router.ts`, `test:phase05` |
| 11 | Audit logging | **Implemented and Verified** | Append-only PostgreSQL triggers (`admin_activity_append_only`, `audit_log_append_only`), `405` on mutating endpoints, redaction of passwords/tokens | `audit/activity.ts`, `test:phase12` |
| 12 | Protected customer galleries | **Implemented and Verified** | Owner/grant checks, SHA-256 share token digests, expiry & revocation, backend download enforcement (`403 DOWNLOAD_DISABLED`) | `private-gallery-router.ts`, `test:phase08` |
| 13 | Secure AI API key management | **Implemented and Verified** | Backend-only `OPENAI_API_KEY`, zero secrets in `apps/web` bundle, daily limits, prompt safety check, private design access | `studio/provider.ts`, `test:phase07` |
| 14 | Common web vulnerability protection | **Implemented and Verified** | **0** `dangerouslySetInnerHTML`, `eval`, `new Function`, `$executeRawUnsafe`, `$queryRawUnsafe`, `innerHTML`, `document.write`; **0** hardcoded secrets; **0** client-exposed private env keys | Static scan + `npm audit` below |

---

## 2. Static Scan & Secret Scan Results
- **Dangerous DOM / SQL / code execution sinks:** **0** hits across `apps/web/src` and `apps/api/src`.
- **Hardcoded API/private keys (`sk-*`, `rzp_live/test_*`, `BEGIN PRIVATE KEY`):** **0** hits.
- **Frontend `import.meta.env.*` references:** Only 2 public non-secret values (`VITE_GA4_MEASUREMENT_ID`, `VITE_WHATSAPP_NUMBER`).

## 3. Dependency Vulnerability Audit (`npm audit --omit=dev --audit-level=high`)
| Package | Severity | Advisory | Fix Path | Current Mitigation & Status |
|---|---|---|---|---|
| `sharp <=0.35.5-rc.1` | High | libvips/libheif/librsvg CVEs (`GHSA-f88m-g3jw-g9cj`, `GHSA-rgj7-g3m4-5g8c`, `GHSA-wq5f-xc86-pv6w`) | Major `sharp@0.35.6` | Strict JPEG/PNG/WebP allowlist, `8 MB` cap, dimension bounds, auth-gated uploads. Schedule tested upgrade before high-volume launch. |
| `zod <4.6.6` | High | `GHSA-mrhx-c7xc-m3w5` (oversized constrained collections) | Major `zod@4.6.7` | Express JSON caps (`16kb`–`32kb` on normal APIs) and bounded array sizes. Schedule planned Zod v4 migration. |
| `prisma` (`deepmerge-ts`, `effect` via `@prisma/config`) | High | `GHSA-ggr8-5vv4-36mx`, `GHSA-7589-6fvf-x4pw` | Major `prisma@8.0.1` | CLI/config-time dependency only (not reachable from HTTP request handlers). |

> Per `AGENTS.md` and safe engineering practice, `--force` major upgrades were **not** applied blindly without full regression testing.

## 4. Pending Security Enhancements & Approvals
- **MFA (TOTP) for privileged accounts (`D03`):** Recommended before general production launch; requires approval & controlled rollout.
- **Password hashing algorithm note:** Currently uses hardened Node.js built-in `scrypt` (zero native C++ addon risk on Windows/Railway). Optional migration to `argon2id` can be evaluated if explicitly requested.
- **Distributed rate limiting:** Add Redis-backed rate limiting / edge WAF when scaling beyond a single Node.js instance.
- **S3 private object storage:** Provision bucket + `@aws-sdk/client-s3` IAM keys before multi-replica hosting.
- **Note on CSP `payment=()`:** When live Razorpay Checkout iframe is enabled (`D07`), confirm whether `payment` Permissions-Policy needs `payment=(self "https://api.razorpay.com")` and allow `https://checkout.razorpay.com` in `scriptSrc`/`frameSrc`.
