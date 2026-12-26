# Phase 03 | Authentication, security and customer account

Preserves the Phase 01 design system, homepage and shared navigation, and the Phase 02 photography, portfolio, public gallery and About pages.

## Implemented features

| Area | Implementation |
| --- | --- |
| Authentication UI | [Auth pages](../apps/web/src/features/auth/auth-pages.tsx): `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/admin/login`, `/super-admin/login` using the approved palette, typography and reusable form/notification components. |
| Customer account | [Account pages](../apps/web/src/features/account/account-pages.tsx): responsive account shell with sign-in guard and navigation for `/account`, `/account/profile` (profile update + password change), `/account/addresses` (CRUD + default flag + confirmation dialog), `/account/settings` (email/WhatsApp opt-ins + active session count), and explicit pending views for `/account/orders`, `/account/bookings`, `/account/gallery`, `/account/coins` and `/account/wishlist`. |
| Role-protected portals | [Portal pages](../apps/web/src/features/account/portal-pages.tsx): `/admin` (Admin/Super Admin landing summary) and `/super-admin` (Super Admin read-only view of append-only `AdminActivityLog` and `AuditLog`). |
| Auth & security backend | [Auth router](../apps/api/src/modules/auth/router.ts), [security helpers](../apps/api/src/modules/auth/security.ts), [rate limiter](../apps/api/src/modules/auth/rate-limit.ts) and [roles helper](../apps/api/src/modules/auth/roles.ts): `scrypt` password hashing with random salt and timing-safe verification, opaque `HttpOnly`/`SameSite=Lax` session cookies (`Secure` in production), server-bound CSRF token validation (`X-CSRF-Token` + `Origin`), session expiry & idle timeout for staff, logout, password reset token verification (single-use, expiring, revokes all active sessions), email verification tokens, anti-enumeration responses, and rate limiting. |
| RBAC & ownership | [Session/permission middleware](../apps/api/src/modules/access/staff-session.ts), [account router](../apps/api/src/modules/account/router.ts) and [governance router](../apps/api/src/modules/access/governance-router.ts): database-backed `CUSTOMER`, `ADMIN` and `SUPER_ADMIN` roles/permissions. Public registration strictly assigns `CUSTOMER` and rejects role fields. Customer address mutations enforce owner scoping (`userId` filter, returning `404` for other users). Ordinary Admins are blocked from Super Admin endpoints, restricted settings and audit logs. Phase 02 photography management routes now enforce CSRF checks (for login sessions) and log IP context. |
| Initial Super Admin provisioning | [Provisioning script](../apps/api/prisma/provision-super-admin.ts) (`npm run db:provision-super-admin`): reads `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_NAME` and `SUPER_ADMIN_PASSWORD` from the environment with zero hardcoded credentials, refuses missing/weak values or duplicate overwrites, ensures system roles/permissions exist, and records an append-only security event. |
| Audit foundation | [Schema](../apps/api/prisma/schema.prisma), [migration](../apps/api/prisma/migrations/20261225000300_auth_accounts_audit/migration.sql) and [audit writer](../apps/api/src/modules/audit/activity.ts): append-only `AdminActivityLog` (now includes `ipAddress`) and `AuditLog` tables protected by PostgreSQL triggers rejecting `UPDATE`, `DELETE` and `TRUNCATE`, `405` HTTP rejections for audit write methods, and recursive redaction of passwords, tokens, secrets and cookies. |

## Database migration

Migration `20261225000300_auth_accounts_audit` adds:
- `User`: `passwordHash`, `phone`, `emailVerifiedAt`, `marketingOptIn`, `whatsappOptIn`, `updatedAt`, and normalised-email `CHECK` constraint.
- `Session`: `csrfTokenDigest`, `audience`, `ipAddress`, `userAgent`, `lastActivityAt`, `createdAt`, plus hex digest and audience `CHECK` constraints.
- `AdminActivityLog`: `ipAddress`.
- New tables: `AuthToken` (single-use expiring `EMAIL_VERIFY` / `PASSWORD_RESET` tokens), `CustomerAddress` (with partial unique index allowing one default address per user), and append-only `AuditLog`.

## Verification

| Check | Result |
| --- | --- |
| `npm run db:generate`, `npm run typecheck`, `npm run lint`, `npm run build` | Passed (`exit 0`) |
| `npm run db:migrate` (local dev Postgres on port `55483`) | Passed — migration `20261225000300_auth_accounts_audit` applied |
| `npm run test:phase03` ([verify-phase03.mjs](../scripts/verify-phase03.mjs)) | Passed — provisioning checks, registration anti-enumeration & privilege rejection, email verification & replay prevention, login/portal isolation, CSRF & Origin checks, address CRUD + IDOR rejection, RBAC boundaries, Admin deactivation revoking sessions, Super Admin protection, append-only DB/API audit checks (with secret redaction), password reset revoking sessions, logout, and **14 routes × 8 viewports (`360`–`1600 px`)** with axe WCAG A/AA checks |
| `npm run test:phase02` regression | Passed — API, publication boundaries, staff permissions, append-only audit, and **53 routes × 8 viewports** |
| Visual spot-check | Reviewed `_login-1440.png`, `_account-1440.png`, `_super-admin-1440.png` and `_account-390.png` in `artifacts/phase-03/` |

## Limitations & pending credentials

- **Email delivery:** Verification and password reset tokens are generated and stored hashed in `AuthToken`; outbound email delivery awaits B2World's approved email provider credentials (`D13`). Tokens are never returned in HTTP responses.
- **Rate limiting:** Currently uses an in-memory sliding-window store suitable for single-instance deployment; multi-instance production should use a shared store (e.g. Redis) or edge rate limiting.
- **Staff MFA:** Pending B2World decision `D03`.
- **Local dev Postgres port:** `apps/api/.env` targets port `55482`, which reported `Permission denied` on bind during this session; verification ran against the existing `artifacts/phase-02-postgres/data` cluster temporarily started on port `55483` and cleanly stopped afterward.
- **Full Admin/Super Admin modules & governance export/reversion:** Scheduled for later phases. No production deployment was made.
