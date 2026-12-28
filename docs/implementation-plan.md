> **Customer review** See [PRD §§2–3 coverage and remaining launch work](customer-acceptance.md) for the 28 page groups, imagery, verification and dependencies.

> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

> **Current scope** See the [storefront revision](storefront-revision.md) for the product-first homepage and the revised requirement for equal Admin and Super Admin permissions. Runtime permission changes are deferred.

# Development approach and feature-wise roadmap

**Status: Phase 00 planning delivered and the Phase 01 customer foundation and Phase 02 photography scope assigned.** Unassigned capabilities require an explicit implementation prompt. PRD §§17–20 and AGENTS.md define completion and acceptance.

## Development approach

1. Resolve the assigned phase's applicable [decisions](decisions.md), scope it against [PRD requirements](prd-requirement-tracker.md), and agree on acceptance evidence. Review existing code and approved UI first.
2. Deliver vertical slices through the normal customer or staff entry points. Implement migration and constraints, domain service and permission checks, API contract, UI states, and end-to-end verification together. Add audit logging with the first administrative operation and reuse the audit service from then on.
3. Use isolated development fixtures and approved provider sandboxes. Add targeted domain tests for pricing/eligibility, SQL integration tests for concurrency and repeat requests, API integration tests for permissions, and end-to-end cases for real workflows. Exercise failure and recovery paths, including provider retries and partial failures.
4. For each phase, run typecheck, lint and production builds, test affected APIs and workflows, and verify affected pages at 360, 390, 430, 768, 1024, 1366, 1440 and a wider viewport (proposed 1600 px). Resolve defects, rerun affected checks, update API documentation and requirement evidence, and report changed files, results, limitations, credentials and remaining work.
5. Use meaningful version-control changes, repeatable migrations, reviewed configuration and regular progress reports. Report blockers when discovered. Release only after approval and the staging verification gate.

## Feature-wise roadmap

| Phase | Scope and deliverables | Decision dependencies | Exit evidence |
| --- | --- | --- | --- |
| 00 | Architecture, ER model, sitemap, wireframes, permission matrix, development approach, API/integration plan, roadmap and requirement tracking | B2World review pending | Documents reviewed for internal consistency and PRD coverage; no application execution |
| 01 | Workspace, Express liveness, design system, customer shell and homepage development preview. Database, staff shells, sessions, identity and audit from the proposed baseline remain pending a separate assignment. | React/Vite and Express approved for this scope. Production hosting and content inputs remain open. | [Phase 01 verification](phase-01.md#verification) |
| 02 | Photography services and details, portfolio, public gallery, About, PostgreSQL/Prisma content APIs, scoped management and append-only audit. Commercial catalogue and support work remain pending separate assignment. | 01; approved business content and studio details pending | [Phase 02 verification](phase-02.md#verification) |
| 03 | Cart, manual photo/text customisation, quotes, checkout, offers/coupons, stock holds, orders, fulfilment, Razorpay and refund/reconciliation including staff operations | 02, D05–D07, D09, D11 (promotion rules) | Verified payment and order lifecycle in sandbox, invalid and replayed callback cases, concurrent stock/coupon limits, validated custom order, late/refund handling |
| 04 | Photography packages, add-ons, resources/availability, customer booking, offline booking, deposit/balance payments, private galleries, access/download/favourites/share expiry | 02–03 payments, D08–D09 | Overlapping bookings rejected under race, correct payment/approval sequencing, private access and grant boundaries |
| 05 | AI Studio generation, editing and presets, saved designs, quotas, previews, print validation and checkout integration | 03, D05, D09–D10 | Real provider sandbox call, capability coverage, private outputs, quota/retry tests and valid personalised purchase |
| 06 | Feedback/reviews and moderation, support tickets, wallets/ledger, eligibility, earning and redemption, Watch & Earn, Play & Earn, referral and loyalty controls | 03–04 domain events, D11–D13 | Ledger balances and replay/race/expiry/refund tests, verified completion, game caps, eligible review and moderation, support access |
| 07 | Notifications, marketing campaigns, recommendations, enhanced Admin/Super Admin dashboards, report and activity export/reversion workflows, GA4 and internal analytics | 02–06 as applicable, D13–D15 | Real test notifications, consent/analytics verification, report totals reconciled, permission and audit export/reversion checks |
| 08 | Cross-phase integration/UAT, accessibility and performance review, complete API/testing and ops documentation, deployment setup and approved launch handoff | D02, D07, D09–D10, D13–D16, UAT review | PRD §18 acceptance evidence, all viewports checked, smoke/restore/rollback rehearsed, credentials configured and written approval before production deployment |

Customer-site accessibility, auditability, test evidence and documentation apply from the first relevant implementation phase. Phase 07 completes governance dashboards, export and controlled reversion views. Capture important changes and expose protected basic audit review with the first relevant Admin workflows.

## Phase 00 closeout

- Deliverables are indexed in [Phase 00 overview](README.md). Approval decisions and missing information are listed separately in [Decisions](decisions.md) and [Integrations](integrations.md).
- Review priority is the architecture and hosting/public-rendering choice (D01–D02), then access/audit boundaries and brand direction (D03–D04, D15). The Phase 01 prompt authorises the customer experience foundation. Obtain separate assignment for other application capability.
- The workspace has no application source or scripts for build, API, functional or responsive tests. Those checks become applicable once the corresponding code and pages exist. Provider credentials and production deployment approval remain pending.

## PRD section 3 customer account entry

The customer request supersedes the separate account gate and header. The signed-out account now uses the login form. Login and registration use the existing studio photograph and shared storefront navigation, including recovery and account routes. Staff login is unchanged. See app/header.tsx, features/auth/auth-pages.tsx, features/account/account-pages.tsx and styles/account.css in apps/web/src.

scripts/verify-customer-entry.mjs passed for login, register, signed-out account, forgot-password, reset-password and verify-email at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px. The first three passed password toggle and required input checks plus axe WCAG A/AA checks at 390, 768 and 1440. Isolated mobile registration and login and Phase 03 backend checks passed. Live email delivery remains outside this UI change.

## PRD section 3 development role shortcuts

Run npm run demo:enable on the migrated local memento_phase02 database, then npm run dev. On /login or signed-out /account the Customer, Admin and Super Admin buttons call the normal portal endpoints. These are real local privileges. Use only with disposable data and never share or tunnel the development server. The generated shared password is kept in the ignored apps/web/.env.development.local file. Enabling again rotates it. Run npm run demo:disable to remove the setting, deactivate the accounts and revoke sessions while preserving audit history. Do not migrate these accounts to staging or production.

Implementation in apps/api/prisma/demo-accounts.ts, apps/web/vite.config.ts and features/auth/auth-pages.tsx. Verified with node scripts/verify-demo-login.mjs on Vite port 5173 for all roles and eight widths on both pages. Production JS checked for absence of the password and credential disclosure UI.

## Personalised frames extension

The five supplied frame designs extend the original 50 fixtures to 55, with 10 in photo-frames. See apps/api/prisma/seed-catalogue.ts and apps/web/public/images/catalog-*frame-*.webp. The preview uses the existing frame customiser. Dimensions, prices, materials and inventory are illustrative. Confirm image permissions and specifications before commercial publication. Verified the homepage, category and five detail pages at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px including image decoding and customisation links. Type checking, lint and web build passed.

## Trending product videos

The homepage storefront features the two supplied portrait clips for the existing Red Thread Black Frame fixture when published and marked trending. Both use local poster images, native controls and user-initiated playback. No duplicate SKUs. Confirm publication rights before public release. Verified playback, pause handoff, detail link and overflow at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px with scripts/verify-trending-videos.mjs.

## PRD section 3 and 5 interactive product revision

See [Live product preview and artwork](live-preview.md). The latest brief adds a 3.5-second hero, custom pixel dimensions, tone and sharpening controls, local AI enlargement, interactive 3D previews and PNG export. Product details and the customiser share the viewer. Print approval and production matching require separate checks.

## Personalised orders · customer fix

Customers can save incomplete work, reopen it under the same product, add a private photo and save a new version. Buy now adds one copy of that version to the active bag and opens checkout for the whole bag. No order is placed until checkout confirmation. Photography session booking remains separate.

The customiser distinguishes product examples from customer art. Required photos cannot be replaced by a caption. When the crop is too small, reduce zoom, fit the product or upload a larger original. Text-only designs are available where the product permits them. No schema migration or new provider credentials are required. Release the API and web build together and smoke-test private uploads on the target host.
