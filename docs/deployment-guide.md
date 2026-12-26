> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

> **Current scope** See the [storefront revision](storefront-revision.md) for the product-first homepage and the revised requirement for equal Admin and Super Admin permissions. Runtime permission changes are deferred.

# THE MEMENTO — Deployment & Operations Guide

> [!IMPORTANT]
> **Production deployment requires explicit B2World approval.** Do not run migrations or deploy against production infrastructure until staging verification and open decisions (`D01`–`D15`) are signed off.

## 1. Approved Architecture

- **Frontend (`apps/web`):** Static React + Vite + TypeScript build (`apps/web/dist/`), deployable to approved CDN/object hosting or served directly by the Node.js API server.
- **Backend (`apps/api`):** Express.js on Node.js (`>= 22.12`), TypeScript compiled to `apps/api/dist/server.js`.
- **Database:** Managed PostgreSQL 16+ with Prisma ORM (`apps/api/prisma/schema.prisma`) and 12 versioned SQL migrations (`20261225000100` through `20261225001200`).
- **Private Uploads & Designs:** Local filesystem path (`MEMENTO_PRIVATE_UPLOAD_DIR`) in development; migrate to an S3-compatible private bucket (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) with signed/proxied owner-checked reads before production launch.

## 2. Environment Variables

Copy [`.env.example`](../.env.example) into your hosting secret manager (backend) and build environment (frontend). Never commit real secrets.

| Group | Variables | Purpose |
| --- | --- | --- |
| Core & DB | `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT`, `DATABASE_URL` | Server binding & managed PostgreSQL connection string |
| Origins | `MEMENTO_APP_ORIGIN`, `MEMENTO_ADMIN_ORIGIN`, `MEMENTO_SHOW_FIXTURES=false` | CSRF origin enforcement & hiding dev fixtures in prod |
| Initial Owner | `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_NAME`, `SUPER_ADMIN_PASSWORD` | One-time Super Admin provisioning (`npm run db:provision-super-admin`) |
| Storage | `MEMENTO_PRIVATE_UPLOAD_DIR` / `S3_*` | Private customer uploads & AI designs |
| Commerce | `MEMENTO_TAX_RATE_BPS`, `MEMENTO_ENABLE_COD`, `MEMENTO_BOOKING_ADVANCE_PERCENT`, `MEMENTO_BOOKING_HOLD_MINUTES` | Server-authoritative GST, COD & booking defaults |
| Proxy & Runtime | `TRUST_PROXY` | Optional hop count (auto-set to `1` on Railway / `production` / `preview`) |
| Razorpay (`D07`) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Payment creation, verification & raw-body HMAC webhooks |
| AI Studio (`D10`) | `AI_IMAGE_PROVIDER=openai`, `OPENAI_API_KEY` | Live text-to-image / image editing |
| Messaging (`D13`) | `RESEND_API_KEY` or `SMTP_*`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Email & WhatsApp outbound delivery |
| Public Web Build | `VITE_WHATSAPP_NUMBER`, `VITE_GA4_MEASUREMENT_ID` | Optional support link & privacy-safe GA4 tracking |

## 3. Build, Migrate & Provisioning Procedure

```bash
npm ci
npm run db:generate
npm run typecheck
npm run lint
npm run build

# Staging / Production (ONLY with approved DATABASE_URL)
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma

# Run once on a fresh database (remove SUPER_ADMIN_* env vars afterwards)
npm run db:provision-super-admin
```

Start the production server:

```bash
npm run start
```

Health check endpoint: `GET /api/v1/health/live` → `{ "status": "ok" }`.

## 4. HTTPS, Cookies, CORS & SEO

- Terminate TLS 1.2+ at the load balancer / reverse proxy and forward `X-Forwarded-Proto: https`.
- `NODE_ENV=production` automatically enables HSTS, `upgrade-insecure-requests`, and `Secure` session cookies.
- Replace `THE_MEMENTO_DOMAIN_PENDING` in [`apps/web/public/robots.txt`](../apps/web/public/robots.txt) and [`apps/web/public/sitemap.xml`](../apps/web/public/sitemap.xml) with the approved production domain before launch.
- Private routes (`/account`, `/admin`, `/super-admin`, `/cart`, `/checkout`, `/payment`, `/gallery/share`) are disallowed in `robots.txt` and served with `X-Robots-Tag: noindex`.

## 5. Payment Webhooks

Configure the Razorpay webhook URL to:

`POST https://<domain>/api/v1/webhooks/razorpay`

Subscribe to `payment.captured`, `payment.failed`, and `refund.processed`. The API verifies the raw request body using timing-safe HMAC-SHA256 (`RAZORPAY_WEBHOOK_SECRET`) and deduplicates deliveries via `ProviderEvent`.

## 6. Backups, Monitoring & Recovery

- **Database backups:** enable automated daily PostgreSQL snapshots with point-in-time recovery (PITR) and verify restore drills on staging quarterly.
- **Audit immutability:** `AdminActivityLog` and `AuditLog` are append-only (enforced by PostgreSQL triggers + HTTP `405` guards). Retain according to B2World legal policy (`D15`).
- **Rate limiting:** current in-memory limiter protects single-instance deployments; place Redis or edge WAF rate limiting in front of multi-instance production scaling.
- **Monitoring:** alert on non-2xx spikes on `/api/v1/health/live`, webhook verification failures, and `NotificationDelivery` retry backlog.

## 7. Railway Deployment Runbook (Recommended Host)

THE MEMENTO is configured as a single-origin Railway service via [`railway.json`](../railway.json), [`.railwayignore`](../.railwayignore), and [`scripts/railway-predeploy.mjs`](../scripts/railway-predeploy.mjs).

### Services to create in one Railway project
1. **App service** (this repository root — Railway runs `npm run build`, pre-deploy `node scripts/railway-predeploy.mjs`, start `npm start`, health check `/api/v1/health/ready`).
2. **PostgreSQL service** (Railway managed Postgres plugin) — link `DATABASE_URL=${{Postgres.DATABASE_URL}}` to the app service.
3. **Persistent Volume** mounted at `/data/private-uploads` (required until the S3-compatible storage adapter is implemented) and set `MEMENTO_PRIVATE_UPLOAD_DIR=/data/private-uploads`.

### Environment modes
- **Storefront Preview (read-only):** `NODE_ENV=preview`, `MEMENTO_SHOW_FIXTURES=true`, `DATABASE_URL` (isolated preview DB). Pre-deploy validates `scripts/check-preview.mjs`, runs migrations, and seeds preview fixtures. Non-`GET`/`HEAD` API requests return `403`.
- **Production (only after B2World approval):** `NODE_ENV=production`, `MEMENTO_SHOW_FIXTURES=false`, `HOST=0.0.0.0`, `DATABASE_URL`, `MEMENTO_PRIVATE_UPLOAD_DIR=/data/private-uploads`, `MEMENTO_APP_ORIGIN=https://<your-domain>`, `MEMENTO_ADMIN_ORIGIN=https://<your-domain>` (no trailing slash). Pre-deploy runs **migrations only** (never seeds fixtures).
  - Run `npm run db:provision-super-admin` **once** with temporary `SUPER_ADMIN_*` variables, then remove them from Railway.
  - `trust proxy` is enabled automatically when `RAILWAY_ENVIRONMENT_ID` is present (or `NODE_ENV` is `production`/`preview`), and `SIGTERM`/`SIGINT` trigger graceful shutdown.
  - Keep the app service at **1 replica** until S3/R2 storage and Redis rate limiting are added.

## 8. CI/CD Pipeline Checklist

1. `npm ci`
2. `npm run db:generate`
3. `npm run typecheck`
4. `npm run lint`
5. `npm run build`
6. `npm audit --omit=dev`
7. Isolated PostgreSQL migration deploy + regression suite (`npm run test:phase01` … `npm run test:phase13`)
8. Manual approval gate before promoting staging → production.
