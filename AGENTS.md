# THE MEMENTO — Project Instructions

## Source of truth and phase scope

- Build THE MEMENTO for B2World (a unit of BTOW Pvt. Ltd.) as a functional, single-vendor e-commerce platform for photography services, AI-assisted photo products and personalised gifts.
- Read the relevant sections and acceptance criteria in the [THE MEMENTO PRD](<THE MEMENTO – AI-Powered Photography, Personalised Products & E-Commerce Platform.pdf>) before each phase. Use the PRD as the primary source of truth for scope, business rules, deliverables and acceptance. Raise material ambiguities or conflicts with B2World before making decisions that depend on them.
- Before application implementation, prepare the review materials required by PRD §20 within the assigned scope. Cover the technical architecture, database design, sitemap, UI/UX wireframes, Admin and Super Admin permissions, development approach, API and third-party integration requirements, and feature-wise implementation plan.
- Implement only the currently assigned phase. Record dependencies and later work in the implementation tracker, then wait for the next implementation prompt. Obtain approval before deploying to production.

## Technology and architecture

- Use React and strict TypeScript, Tailwind CSS and shadcn/ui for the frontend.
- Use a Node.js backend with PostgreSQL and Prisma ORM. Keep frontend UI, backend business logic and database access separate.
- Use secure session-based authentication and S3-compatible image storage.
- Use Razorpay or another approved payment gateway, an approved AI image-generation API, email and WhatsApp integrations, and GA4 plus internal analytics. Use approved cloud hosting for deployment.
- React with Vite and Express.js on Node.js are proposed implementation choices. Document the rationale for any alternative stack or other architecture change requiring approval under PRD §13 and obtain B2World approval before adopting it.

## UI and UX

- Design a premium photography and luxury gifting experience with modern editorial layouts, intuitive navigation, photography galleries and interactive product previews where required by the phase.
- Use the exact palette consistently across customer and administrative interfaces.

  | Token | Colour |
  | --- | --- |
  | Warm Ivory | `#F4EFE8` |
  | Charcoal | `#171717` |
  | Muted Gold | `#B69A78` |
  | White | `#FFFFFF` |
  | Soft Beige | `#E8DED2` |

- Use Playfair Display or Cormorant for headings and Inter for body text. Reuse design tokens and components to maintain consistent typography, spacing, visual hierarchy, colours and interaction patterns.
- Avoid generic AI-looking design, unnecessary gradients, excessive glassmorphism, oversized rounded cards, unnecessary badges and excessive animation. Use restrained transitions that serve the interaction.
- Use realistic, high-quality photography and original product imagery. Use appropriately licensed stock, approved brand assets or original imagery with appropriate usage rights. Optimise image sizes and compression, and lazy-load offscreen imagery where appropriate.
- Preserve previously approved UI components. Redesign or replace one only for a valid, documented reason.

## Mandatory responsive verification

- Test every implemented customer and administrative page at **360, 390, 430, 768, 1024, 1366 and 1440 px**, and at a representative viewport wider than 1440 px. Retest all affected pages at these widths after each phase, including relevant states and workflows.
- Verify that pages have no horizontal overflow, overlapping content, clipped text, broken layouts or inaccessible interactions. Check navigation, responsive tables and charts, touch targets, keyboard access and visible focus, colour contrast, and form validation. Record results by page and viewport.

## Development and data integrity

- Inspect the existing codebase, applicable instructions and current implementation before making changes. Preserve working functionality and reuse existing components and logic where appropriate.
- Keep the code clean and modular. Maintain strict TypeScript standards, versioned Prisma migrations, appropriate database constraints and indexes, and API documentation. Use Git and meaningful commits when committing changes.
- Load secrets from environment variables and keep provider credentials server-side. Keep production business data and settings configurable. Validate API inputs and file uploads on the server.
- Enforce authentication, ownership and role-based permissions on the backend. Distinguish Customer, Admin and Super Admin privileges. Apply password hashing, secure session management and rate limiting. Protect private customer galleries with authorised access and expiring share links, and require consent before exposing private photos publicly.
- Protect inventory, confirmed booking slots, orders, payments, refunds and coin balances with appropriate constraints, transactions and idempotency where retries or concurrency can occur. Prevent double booking, duplicate orders and duplicate reward claims.
- Implement append-only administrative audit logging from the first administrative operation. Record the actor name and ID, action, affected module or page, previous and new values, timestamp, IP or session context where appropriate, approval status where applicable, and reason or description. Enforce append-only access for ordinary Admins on the backend. Record eligible reversions as new actions and preserve the original history. Provide Super Admin review, search, filtering and export in the relevant phase.
- Verify payments on the server and verify webhook signatures. Maintain payment logs and reconciliation, keep card details with the gateway, and confirm paid orders or issue payment-linked coins only after server-side verification.
- Use a transaction-based coin ledger with a corresponding entry for every balance change. Enforce configured limits and verify eligible video completion and game rewards on the server before issuing coins.
- Enforce AI usage limits, validate uploads and record generation history. Validate image dimensions and print quality before accepting a custom order. Treat AI previews as previews until those checks pass.
- Integrate real provider APIs. Clearly label test fixtures and sandbox results. Document pending credentials or approvals and leave incomplete or unverified integrations marked accordingly.

## Traceability and phase completion

- Maintain a requirement-traceability document that maps every PRD requirement and acceptance criterion to its source section, assigned phase, implementation location and status, and verification evidence or test status. Maintain the implementation tracker and report blockers early.
- Complete the following after each implementation phase.

  1. Review completed functionality against the assigned requirements and acceptance criteria.
  2. Run type checking, linting and production builds.
  3. Test relevant APIs and critical workflows, including applicable permission and failure cases.
  4. Verify every affected page at the mandatory viewport widths.
  5. Fix identified errors and rerun the affected checks.
  6. Update project documentation, the requirement-traceability document and the implementation tracker.
  7. Report completed features, modified files, test results, limitations, missing credentials and remaining tasks. Identify any checks that could not run and why.

- Stop at the assigned phase boundary and wait for the next implementation prompt.
