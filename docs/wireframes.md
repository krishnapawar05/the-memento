# Major page wireframes

**Status: proposed low-fidelity layouts for review.** Pipes indicate adjacent desktop regions. Mobile lines specify reading and interaction order. The supporting [sitemap](sitemap.md) covers every PRD page and [guidelines](ui-ux-guidelines.md) define visual tokens and responsive checks. Design review should settle hierarchy, navigation and operational workflows before implementation. Wireframes use text blocks to represent content and do not imply approved copy or assets.

## Home

Route `/`

```text
Desktop
Navigation | Search | Account | Cart
Hero photograph + headline + Shop / Book
Photography services | Featured products
Offer strip | Gallery | Approved testimonials
```

**Mobile**  Menu / logo / cart → hero → book/shop → service cards → products → gallery → testimonials → footer.

Use rights-cleared photography and link each card to a real service or product.

## Shop

Route `/shop`

```text
Desktop
Breadcrumb | Shop | Search
Category / price filters | Sort + product grid
Sticky filter column | Results + pagination
Recently viewed | Compare selected
```

**Mobile**  Search → filter/sort drawer → two-column or single-column cards → pagination.

Keep filters in the URL. Provide accessible remove-filter and empty results states.

## Product detail

Route `/shop/products/:productSlug`

```text
Desktop
Breadcrumb | Product name
Image gallery | Price + variants + availability
Thumbnails | Personalise / Add to cart / Buy now
Details | Reviews | Related products
```

**Mobile**  Swipe/step image gallery → title and price → variants → actions → details → reviews → related products.

Disable invalid combinations with reasons. Update selected price and stock before adding.

## Customisation

Route `/shop/products/:productSlug/customise`

```text
Desktop
Product name | Back to product
Live mock-up | Variant, photo and text controls
Print area | Crop controls + quality guidance
Reset | Price + Save / Add to cart
```

**Mobile**  Product choice → upload/text → preview and crop → quality result → add to cart.

Handle upload progress, invalid type and print-quality failure with actionable guidance.

## AI Product Studio

Route `/studio`

```text
Desktop
Studio | Saved designs
Product type + photo + prompt | Preview canvas
Template/style + Generate | Regenerate / Edit / Download
Usage status | Size/material/qty + Save / Add to cart
```

**Mobile**  Product → consent/upload → prompt/style → generate → progress/preview → variant/quality → save/add.

Show quota, cancellation handling, processing and retry states. Add to cart only once required validations pass.

## Photography service and booking

Route `/photography/:serviceSlug/book`

```text
Desktop
Service name | Package comparison
Date/time picker | Package and price summary
Location + notes + references + add-ons | Deposit policy
Request / Pay according to booking policy
```

**Mobile**  Package → availability → event details/add-ons → review → request/payment → booking status.

Explain held versus confirmed times, and recover gracefully if a slot becomes unavailable.

## Portfolio and gallery

Route `/gallery/:albumSlug`

```text
Desktop
Album title | Categories | Access state
Right-sized masonry or grid
Photo lightbox: previous / next / close
Authorised favourite / download / share
```

**Mobile**  Filters → gallery grid → full-screen lightbox → allowed actions.

Show expired or unauthorised share states without exposing album details. Escape closes the lightbox.

## Cart

Route `/cart`

```text
Desktop
Cart | Continue shopping
Product, design thumbnail and qty | Order estimate
Remove / edit design | Coupon and coins preview
Availability messages | Proceed to checkout
```

**Mobile**  Cart item cards → edit qty/design → pricing estimate → checkout.

Explain price, offer or stock changes. Save cart on recoverable errors.

## Checkout and payment

Route `/checkout`

```text
Desktop
Address → Delivery → Review → Pay
Address and delivery form | Order totals
Offers / coins | Verified totals + payment method
Review and place order | Secure gateway handoff
```

**Mobile**  Address → delivery → discounts → totals → pay → status with next action.

Display pending until the backend verifies payment. Protected retry reuses the order where policy allows.

## Account, orders and bookings

Route `/account`

```text
Desktop
Account tabs | Profile and preferences
Orders/bookings list | Selected detail
History and filters | Tracking / receipt / support
Gallery | Coins | Wishlist | Addresses
```

**Mobile**  Account menu → lists as cards → detail with timeline, receipt and support.

Empty, pending and complete states have clear next actions with no invented tracking dates.

## Rewards, Watch & Earn and Play & Earn

Route `/rewards`

```text
Desktop
Reward balance | My Coins
Ways to earn | Activity cards and limits
Player or game area | Earned / pending / unavailable
Redemption rules | Transaction history
```

**Mobile**  Balance → activity cards → selected activity → reward result → history.

Show reward value before play, verify completion, and explain a reached limit.

## Admin dashboard

Route `/admin`

```text
Desktop
Sidebar | Business dashboard | Date range
Sections | Orders/revenue/bookings metrics
Sections | Low stock, payments and pending reviews
Sections | Paged work queues and reports
```

**Mobile**  Menu → metric grid → priority queue cards → dashboard charts → reports.

Use date filters and accessible chart alternatives. Surface operational statuses and clear empty states.

## Admin list and editor

Route `/admin/products/:id`

```text
Desktop
Sidebar | Breadcrumb / Search and filters
List, status and pagination | Detail/editor
Variant & inventory fields | Media and publishing
Save/submit | Validation plus reason for sensitive changes
```

**Mobile**  List cards → detail → stacked field groups → preview → save or submit.

Expose current version, preserve input on validation/conflict, and enforce confirmation for sensitive actions.

## Super Admin activity and access

Route `/super-admin/activity`

```text
Desktop
Governance sidebar | Activity / Staff / Roles
Search + actor/date/module filters | Export
Audit event rows | Selected change details
Before and after + approval state | Eligible reversion
```

**Mobile**  Menu → filters drawer → audit cards → details → stacked diff → guarded action.

Explain reversion eligibility. Redact protected values even in exports and show intent via explicit reason.
