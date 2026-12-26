# Technical architecture

**Status: React/Vite and Node.js/Express foundation authorised for Phase 01. Remaining decisions are tracked separately.** PRD §§1, 13, 15–17, 19–20.

Use a modular monolith with one Node.js application, one PostgreSQL database and a separate React frontend. Prefer React/Vite for the web build and Express for the Node.js HTTP layer. Vite keeps UI build concerns separate and Express lets the same backend own REST, sessions and webhooks. The approach fits the single-vendor scope and lets checkout, inventory, rewards and audit writes share a database transaction. Phase 01 uses a client-rendered local preview. Confirm the production public-page rendering and publishing approach before implementing it.

```mermaid
flowchart LR
  Customer["Customer / Admin / Super Admin"] --> Edge["HTTPS origin"]
  Edge --> Web["React web / public page output"]
  Edge --> API["Node.js REST / Express"]
  API --> PG[("PostgreSQL / Prisma")]
  API --> S3["S3-compatible media"]
  PG --> Jobs["Job runner from API codebase"]
  Jobs --> S3
  Jobs --> Third["Payment / AI / email / WhatsApp"]
  Third -->|"Signed callbacks where supported"| API
  Web -->|"Consented client events"| GA4["GA4"]
  API -->|"Verified events"| PG
```

## Runtime and repository

- Serve the web build and `/api/v1` under one HTTPS origin via the approved host. Expose public category, product, service and editorial pages with meaningful HTML and per-route metadata for indexing. Proposed approach is Vite with build-time or on-demand public-route prerendering tied to publishing. Confirm refresh strategy, preview URLs, storefront freshness and invalidation before implementation. Stock, eligibility and payable totals always come from the backend. Exclude account, private gallery and staff routes from indexing.
- Express handles request parsing, session checks, input validation, permissions and response mapping. Domain services handle transitions and business rules. Repositories and infrastructure adapters handle persistence, object storage and providers. Controllers call services, and cross-module calls use service interfaces and a shared transaction where needed.
- Use a PostgreSQL-backed outbox/jobs table and a runner from the same codebase for asynchronous generation, fulfilment notifications, cleanup, bounded retries and reconciliation. Lease work with bounded claims, retry with backoff, expose failed jobs for investigation and use stable deduplication keys. Run separately as a process only where the host or workload requires it. External calls happen after commit. If a provider lacks safe retries, reconcile uncertain operations before reissuing them.
- Plan local development, staging with separate provider sandboxes, and production with separate credentials, database and media. Use managed PostgreSQL with backups and restore drills, migrations as a controlled release step, health/readiness probes, structured redacted logs with correlation IDs, and alerts for reconciliation discrepancies, processing backlog and repeated failures.

```text
apps/
  web/src/
    app/                  routing, shell, session, route boundaries
    features/             storefront, account, studio, admin, super-admin
    components/
      ui/                 shadcn primitives and theme adapters
      shared/             cards, media, forms, tables, states
    styles/               design tokens and global styles
  api/src/
    http/                 routing, middleware, request/response mapping
    modules/              domain services, domain rules, repositories
    integrations/         S3, payment, AI, messaging, analytics adapters
    jobs/                 outbox processing and scheduled reconciliation
  api/prisma/
    schema.prisma
    migrations/
packages/
  contracts/              shared public DTOs and runtime validation schemas
docs/
```

| Business module | Owns |
| --- | --- |
| Identity and access | Accounts, addresses, sessions, roles, permissions |
| Content and catalogue | Editorial publishing, galleries' public entry points, products, variants, categories, stock, search |
| Commerce | Carts, quotes, promotions, order history, fulfilment and checkout orchestration |
| Payments | Payables, attempts, refunds, webhooks, receipts and reconciliation for orders and bookings |
| Photography | Services, packages, add-ons, resource availability, holds, bookings and enquiries |
| Media and galleries | Upload ownership and processing, portfolio, album access, favourites and share grants |
| Studio | Templates, quality rules, consent-aware generation, usage and design versions |
| Rewards and engagement | Wallet and expiry, claims, watch/play, loyalty, referrals and lifecycle campaigns |
| Feedback and support | Reviews, moderation, feedback, support tickets and contact enquiries |
| Messaging and analytics | Notification delivery, consent, reports, verified business events and GA4 |
| Administration and audit | Shared operational services, privileged governance, approvals, append-only logs |

Use shared components for product/service cards, galleries and previews, filters, form fields, status, summaries, dashboards and tables. Keep Prisma records and provider secrets server-side. Use DTOs across the browser boundary and URL-backed shop filters. Start with PostgreSQL search and indexes and measure before adding search infrastructure.

## Trust and data boundaries

- Store opaque session IDs in Secure, HttpOnly, SameSite cookies and persist expiring sessions server-side. Rotate sessions after authentication and privilege changes, revoke on logout or suspension, and check current permissions server-side. Use a modern password hash, rate limits for sensitive endpoints and CSRF protection for cookie-authenticated writes. Staff bootstrap and MFA policy are pending.
- Enforce object ownership or explicit gallery grant in query/service paths. Keep private storage separate from public delivery, use short-lived scoped reads after authorisation, and disallow public media promotion without recorded consent. Do not log signed URLs, credentials, raw customer photos, session tokens or unnecessary personal data.
- Use server-derived, immutable order and booking snapshots and verified provider events for paid status. Capture user intent with idempotency keys and guard state transitions. Write administrative mutations and redacted audit entries in the same commit.
- Keep public derivatives CDN-cacheable. Issue purpose-bound private upload grants, validate final object content and metadata on the server, quarantine pending validation, and queue deletion when retention policy allows. See [media and integrations](integrations.md).
- Restrict database service roles and protect secrets using environment-backed deployment configuration. Introduce provider credentials per environment and retain operational and audit records according to the approved policy.

See [database design](database-design.md), [REST API plan](api-specifications.md) and [decisions](decisions.md).
