> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

# Storefront revision for B2World

This meeting revision supersedes conflicting homepage and staff-role requirements in the original PRD. Keep the existing React, Express and PostgreSQL application.

## Client review

- [Photojaanic](https://www.photojaanic.com/) groups formats under books, frames and prints and shows prices during discovery. THE MEMENTO uses its own two-image carousel, category buttons and compact price cards. No reference assets, offers or prices were imported.
- [Mixbook wedding album](https://www.mixbook.com/all-photo-books/modern-wedding-5369) illustrates how page layouts and paper options can help shoppers choose an album. Consider these options when approved specifications arrive.

## Current implementation

The homepage replaces the old static Shop block with four API results per selection. View all retains the filter and opens the existing catalogue. Product names open details. Available customisable products open the existing editor. The header search covers services and products. The two original generated WebP banners are preview imagery awaiting client approval. Photography, portfolio, studio, support and published offers and testimonials remain available.

GET /api/v1/products accepts collection=prints for products tagged print or prints. Search also matches the category name. The wedding shortcut uses the existing photo-albums category. Confirm dedicated wedding taxonomy and final products before launch. Bulk marriage orders open the contact page for quotes. No automated bulk pricing.

The local PostgreSQL target was unreachable and the catalogue had no published products. npm start now runs the same managed database check as npm run dev. Run from the project root with apps/api/.env configured. Use npm run db:status to diagnose outages. For a fresh isolated development database, set MEMENTO_SHOW_FIXTURES=true outside production and run npm run db:migrate, npm run db:seed and npm run db:seed-catalogue after installing and building. Check /api/v1/health/ready, /api/v1/services and /api/v1/products. The web-only dev command still needs a running API. Database outages remain visible and retryable.

## Railway client preview

Use a separate Railway project with an empty PostgreSQL service and a protected preview domain. Upload only this project directory. The local Git root is above the project. Never push that parent tree. Exclude environment files, local database files and private media. Keep Node 22.12+ and development dependencies for Prisma, tsx and Vite.

Set NODE_ENV=preview, MEMENTO_SHOW_FIXTURES=true, DATABASE_URL from the preview database service, HOST=0.0.0.0 and MEMENTO_APP_ORIGIN to the exact preview HTTPS origin. Use Railway's PORT. Do not attach production credentials or customer data. railway.json builds both workspaces, checks preview variables before migrations and both fixture seeds, then starts Express with readiness on /api/v1/health/ready. See [Railway configuration](https://docs.railway.com/reference/config-as-code) and [health checks](https://docs.railway.com/deployments/healthchecks).

Preview mode rejects non-GET/HEAD API methods. Test navigation, search, albums, frames, customisation entry and photography on the generated domain before sharing. Writes including sign-in, subscriptions and order placement are intentionally disabled in this preview. Remote deployment and domain checks remain pending. This configuration is preview-only.

## Subsequent phases

- PRD §10 and the previous matrix separate administrative powers. Latest client direction requires identical permissions for Admin and Super Admin, with Customer remaining separate. Retain immutable audit history. Reconcile staff provisioning, protected settings, approvals and self-escalation tests before changing enforcement. Existing role enforcement remains unchanged.
- Revisit the existing customer sign-in and registration journey using Amazon and Flipkart as interaction references. Any demo credentials must be isolated and provisioned outside source control.
- Staff manually maintain and publish the catalogue. Customers only browse and buy. Homepage data refreshes on a new request. Verify admin publishing through to public listings in the management phase.
- Confirm Razorpay and COD rules, including mapping delivery areas or distance bands to ₹10–15. Calculate charges server-side and show them before confirmation.
- Deliver new-order alerts to the admin by email or WhatsApp independently of browser activity. Confirm recipients, provider credentials, templates, retry policy and duplicate prevention.
- Coordinate a Google Meet review with Krishna. Call before meetings. No outbound messages or appointments were made.

## Local verification

The production build, type check and lint passed. Run npm run test:phase01 and node scripts/verify-store-preview.mjs against the isolated seeded database after building. The newsletter success response is intercepted in the browser test. This does not verify a mailing provider.

Every row passed at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 CSS pixels in headless Chrome. Measurements follow font loading and rendering after navigation or resize.

| Routes | Checks |
| --- | --- |
| / | Controls, overflow, interactions, image decode, keyboard menu, accessibility scan |
| /photography and /shop/products/heirloom-album | Service images, search navigation and layout |
| /photography/weddings, /portfolio, /portfolio/weddings-editorial | Render and horizontal overflow |
| /gallery, /gallery/weddings-preview, /about | Render and horizontal overflow |
| /shop?collection=prints, /shop/products/portrait-frame/customise, /contact | Render and horizontal overflow |

Visual review included 360 and 1440 homepage screenshots and the desktop photography listing. No physical devices or remote Railway deployment were tested.
