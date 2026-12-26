> **Current scope** See the [storefront revision](storefront-revision.md) for the product-first homepage and the revised requirement for equal Admin and Super Admin permissions. Runtime permission changes are deferred.

# Admin and Super Admin role-permission matrix

**Status: proposed permission boundaries.** PRD §§7, 9–10, 16. Customer rights apply to owned resources or scoped gallery grants. Operations are server-enforced and denied by default. Super Admin inherits operational capabilities while remaining subject to data integrity, privacy and audit controls.

| Capability ID | Customer | Admin | Super Admin |
| --- | --- | --- | --- |
| `account.self` | View/edit own profile and addresses | Own profile | Own profile |
| `customers.read`, `customers.manage` | Own data | Operational reads and approved customer management | Full governed access and suspension |
| `catalog.manage`, `inventory.adjust` | Browse published | Manage products, categories, variants, stock, images and SEO | Same and governed overrides |
| `orders.operate` | Create and track own | Manage fulfilment and approved cancellations | Same and allowed overrides |
| `booking.manage`, `booking.approve` | Request, pay and view own | Manage packages, schedules, enquiries, approvals and offline bookings | Same and allowed overrides |
| `gallery.manage`, `gallery.grant` | View granted albums, favourite and download when allowed | Manage albums/access for operations, with privacy constraints | Same and governed access, including private collections as needed |
| `feedback.moderate`, `support.manage` | Submit and view own status | Approve, reject, hide or respond; manage tickets and enquiries | Same and report/export where permitted |
| `content.edit`, `content.publish` | View published content | Draft/edit and publish allowed changes under D15 | Publish, approve or override allowed content |
| `promo.manage` | View/apply eligible offers | Create, edit, activate, deactivate and schedule offers/coupons | Same and allowed overrides |
| `wallet.read`, `wallet.adjust` | View/redeem own | View wallets/reports and credit/debit with required reason and approved limits | Same and approved exceptions |
| `rewards.activity.manage`, `rewards.redemption.manage` | Earn where eligible | Configure activities, games, videos and earning limits; redemption/expiry controls as delegated | Configure exchange rate, minimum, max per order and expiry, and delegate permitted policy controls |
| `studio.configure`, `studio.activity.read` | Own requests/designs | Manage templates, styles and allowed limits; scoped support visibility | All generation activity under privacy policy and approved policy overrides |
| `payments.read`, `refunds.request`, `refunds.approve` | Own payment status/receipts | Inspect payment/refund status, request or execute within policy, record approved offline payments/refunds | Inspect reconciliation and approve/override where allowed |
| `reports.read`, `notifications.manage` | Own notifications and preferences | Operational dashboards/reports and approved messaging/templates | All governed reports/settings and approved exports/messaging |
| `settings.operational`, `settings.restricted` | Public settings view | Manage permitted operational settings; restricted settings only through explicit approved grants | Govern settings and safe overrides |
| `access.admin.manage`, `access.roles.manage` | None | None | Create/deactivate Admins, manage roles/permissions; Super Admin elevation and bootstrap follow D03 |
| `audit.activity.read`, `audit.export`, `audit.revert` | None | No global audit access by default | Search/filter activity, inspect before/after, export, detect suspicious actions, request eligible reversion |
| `audit.security.read`, `approvals.decide` | None | View own assigned approval status through operational workflow | Review security events and decide governed approvals |
| Audit row edits or deletion | None | None | None through the application |

## Enforcement and audit

- Map each route to a permission and then check object scope, transition requirements, approval, and caps in the domain service. Prefer explicit grants for restricted operations. Untrusted request fields never set role, approval actor or owner. Changes to access take effect immediately through permission refresh/session revocation.
- For privileged activities, store actor identity, action, module/page, entity, time, appropriate IP/session context, reason, redacted before/after and approval status. Privileged exports and private-media access should create auditable events under the approved policy. Give application roles insert/read as needed and deny audit-table update/delete at the database layer.
- For controlled reversion, Super Admin previews an allowlisted change and provides a reason. The server checks eligibility, current version and business invariants before appending the inverse action. Financial changes use their domain reversal/refund process.
- Test every permission family for allowed role, Customer ownership, wrong-role denial and applicable stale/revoked session. Test approval restrictions, append-only SQL privileges and masking of secrets in audit output. Thresholds, publish workflow, delegated use of restricted settings and staff MFA are pending D03 and D15.

## Phase 02 enforcement

The photography management API checks current PostgreSQL-backed grants for an active server session. Scope codes are `photography.manage`, `portfolio.manage`, `gallery.manage` and `content.edit`. A matching staff Origin and reason are required for administrative writes. Change history is append-only and saved atomically with each mutation. Staff onboarding, session issuance and governance screens remain pending.
