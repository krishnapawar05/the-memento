# Decisions, information and approvals

Entries are **pending B2World confirmation** unless recorded below. Record owner, decision, approval date and affected documents here before dependent work. Roles below identify intended approvers, subject to B2World assignment.

| ID | Decision or input | Proposed direction / information needed | Proposed owner | Needed before |
| --- | --- | --- | --- | --- |
| D01 | Architecture and tooling | Phase 01 prompt authorised React/Vite, Express/Node.js, strict TS, Tailwind, shadcn/ui and the separate web/API workspace. PostgreSQL, Prisma and jobs remain planned for a separately assigned implementation scope. | Technical lead | Phase 01 scaffold |
| D02 | Hosting, rendering and environments | Approve cloud host/region, domain and DNS, database/storage, public SEO rendering and publication strategy, secrets, backups, recovery targets and staging access. | Technical lead / operations | Hosting baseline and public rendering |
| D03 | Identity and access | Confirm staff MFA, initial Super Admin setup, verification/reset and session timeouts, permissions and privacy-related staff access. | Business / technical lead | Staff authentication and grants |
| D04 | Design and brand | Approve information hierarchy, sitemap and wireframes, font choice, logos, owned/licensed photography and product imagery, copy and contact details. | Brand owner | Public design implementation |
| D05 | Product and fulfilment | Supply catalogue, SKUs, variants, stock model, print formats, sizing and quality, production deadlines, shipping zones/rates and fulfilment/tracking process. | Operations | Catalogue, customisation, checkout |
| D06 | Checkout and policies | Confirm selling currency, tax/invoicing treatment, order cancellation/returns, payment methods and COD, stock hold expiry and late-payment/refund handling. Provide approved policies. | Finance / operations | Commerce pricing and payment flow |
| D07 | Payments provider | Approve Razorpay or alternative, payment/refund authority and thresholds, reconciliation cadence, merchant onboarding, test account and webhook setup. | Finance | Payment integration |
| D08 | Photography operations | Supply services, pricing, add-ons, studio time zone/resources, scheduling/capacity, lead times, hold policy, approval versus prepayment sequence, deposit/balance and refunds. | Studio operations | Booking implementation |
| D09 | Privacy, media and policy | Confirm gallery consent workflow, links/download policies, data and object retention, deletion and legal holds, customer photo permissions, terms and AI data use. | Business / privacy owner | Media uploads and galleries |
| D10 | AI and print | Approve provider/model, data residency/retention and supported operations, budget, quotas, moderation, SLA, terms, templates and print-spec acceptance. | Brand / operations / technical lead | AI integration |
| D11 | Promotions and loyalty | Confirm coupon stacking, eligibility/limits, coin conversion/rounding, order limits, earn/redeem/reversal rules, expiry, referrals and membership thresholds. | Marketing / finance | Promotions and reward accounting |
| D12 | Video and games | Confirm licensed media, supported completion signal or controlled playback, reward/play caps and reward game rules. | Marketing / business | Watch & Earn and Play & Earn |
| D13 | Notifications, support and campaigns | Supply sender identities, templates, WhatsApp business account, opt-in rules, support queues/SLAs, newsletter and campaign approvals. | Marketing / support | Sending and support rollout |
| D14 | Reporting and analytics | Approve KPI definitions, time zone, GA4 consent/tag plan, reporting access and retention. | Marketing / finance | Analytics integration |
| D15 | Publishing and governance | Approve publish/review workflow, restricted settings, refund/coin override policy, controlled reversion allowlist and audit access/retention. | B2World operations | Privileged operations |
| D16 | Release and launch | Confirm phase assignments, UAT owners, launch date, production go/no-go authority and rollback procedure. | B2World project owner | Phase scheduling and production |

Credentials are inventoried in [integration requirements](integrations.md). Ask for access or secure secret-store provisioning. Record only references and access status in project documentation.
