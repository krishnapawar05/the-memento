> **R2 storefront** The [50-product storefront revision](storefront-50.md) supersedes R1 homepage, catalogue and enquiry details. R1 role and provider decisions remain open.

# UI/UX design guidelines

**Status: proposed for brand review.** PRD §§2–3, 15 and AGENTS.md. See [major page wireframes](wireframes.md).

## Visual system

| Token | Hex | Use |
| --- | --- | --- |
| Warm Ivory | `#F4EFE8` | Storefront background |
| Charcoal | `#171717` | Text, outlines, dark buttons and focus treatment |
| Muted Gold | `#B69A78` | Dividers, restrained highlights and supporting accents |
| White | `#FFFFFF` | Product images, form and admin surfaces |
| Soft Beige | `#E8DED2` | Editorial sections and secondary surfaces |

Propose Playfair Display for display headings and Inter for body/UI. Cormorant is the PRD-approved alternate pending brand sign-off. Use an editorial grid with a steady reading rhythm, comfortably spaced forms and imagery-led merchandising. Use Charcoal for readable text on light backgrounds and check actual combinations before approval. Communicate states with text and iconography as well as colour.

Use original product imagery and rights-cleared or B2World-approved photography for each category. Show true materials, scale and finishes where available. Keep aspect ratios stable, use responsive derivatives, defer offscreen media and set meaningful alternative text. Track media consent separately for customer photos and confirm public rights before publishing.

## Shared patterns

- Customer shell with logo, Photography, Shop, Studio and Gallery navigation plus search, account and cart. Mobile uses a keyboard-accessible menu and labelled controls. Footer covers contact, fulfilment/policies, FAQ and social channels.
- Reuse shadcn/ui primitives, buttons, labelled input groups, breadcrumbs, product/service cards, option pickers, responsive image galleries, filter drawers, progress steps and order totals. Make state, price and availability explicit before committing.
- Design the console for operational work. Use a compact sidebar, table filter row, status cells, trend views and detail panels with explicit actions and confirmation. On smaller screens stack filters and represent priority fields as records; use labelled scroll regions for genuinely tabular data within the page width.
- Show validation by field and in a summary where appropriate, preserve form entries, and restore focus following dialogs and errors. Explain disabled actions. Design loading, empty, error, success, permission and stale states as part of each workflow. Keep reduced-motion support, keyboard access and visible focus.
- Avoid generic visual effects, excessive motion, unnecessary badges and oversized rounding. Preserve approved components unless a documented reason requires change.

## Responsive and accessibility acceptance

Test each affected page and meaningful state at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 px as the proposed wider sample. Check page overflow, clipping and overlaps, navigation, long text, form errors, keyboard and touch access, focus order, image resizing, tables, lightboxes and sticky controls. Check real image and content variants with browsers and record viewport evidence. Proposed accessibility target for implementation review is WCAG 2.2 AA. Actual conformance depends on testing the implementation.
