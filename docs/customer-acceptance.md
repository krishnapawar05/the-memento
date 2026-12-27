# Customer website acceptance review

This review covers the supplied PRD §§2–3 screenshots, the revised storefront brief and the remaining launch conditions in §18. The screenshots list behaviours and image subjects. The storefront remains product-first. No staff permissions changed.

## Imagery and content

The local preview uses responsive WebP photography. The photography catalogue covers weddings, pre-weddings, couples, babies, family and portraits. The seeded catalogue covers framed pictures, albums, wall art, printed gifts and mugs. The new original generated studio and invitation scenes are illustrative, not images of B2World premises or actual inventory. See apps/web/public/images/portrait-studio-* and invitation-* at 480, 768 and 1200 widths. Approve or replace preview images, catalogue records, package prices and stock before publication.

## Customer pages and evidence

Source paths below are relative to apps/web/src/features. Numbers identify scripts/verify-phaseNN.mjs. Store means scripts/verify-store-preview.mjs. A route check covers layout, not live provider delivery. The development catalogue has a fixed count only in the seeded preview test.

| PRD §3 page | Implementation and local evidence | Remaining dependency |
| --- | --- | --- |
| Home | home, Store checks carousel, ten groups of five unique links, each detail API and images | Approved offers and testimonials only |
| About Us | photography/about, Store checks studio preview | Real team profiles and final story |
| Photography Services | photography/services, 02 and Store, package links from GET /api/v1/services | Approve packages |
| Service Details | photography/services and booking-page, 02, 06 API and 08 review | Confirm prices and availability |
| Portfolio | photography, 02 category and project interactions | Cleared projects |
| Gallery | photography/gallery and community, 02 and 08 public, private and revocable shares | Client consent and durable storage |
| Shop | shop, Store and 04 catalogue and filters | Production catalogue |
| Product Details | shop/product-detail-page, 04 and 08 | Approved variants and inventory |
| AI Product Studio | studio, 07 API local edits, limits and provider unavailable state | Real generation credentials and acceptance |
| Customisation | shop/customise-page, Store guest blob image and text, 04 private files and print checks | Validate physical output |
| Offers | marketing, 10 eligibility, limits, expiry and reversal | Publish campaigns |
| Rewards | rewards, 09 API ledger and redemption | Approve economics |
| Games | rewards, 09 API five games | Confirm reward limits |
| Watch & Earn | rewards, 09 API completion and credit | Approved video and rules |
| Cart | commerce, 05 item and quote checks | Production inventory |
| Checkout | commerce, 05 COD, stock and idempotency | Shipping, tax and distance-based ₹10–15 COD mapping |
| Payment Status | commerce, 05 payment route, simulated webhook and refund tests | Real Razorpay reconciliation and refund verification |
| My Orders | commerce, 05 history and detail | Confirm fulfilment and tracking workflow |
| My Bookings | photography, 06 API holds, expiry and concurrency | Operational calendar |
| My Gallery | community, 08 signed-in albums, access and downloads | Private object storage |
| My Coins | rewards, 09 API history, debit and reversal | Approved rates and expiry |
| Wishlist | shop, 04 saved items | Production catalogue |
| Feedback & Reviews | community/feedback-page and review-form, 08 private photo submission and moderated product and service reviews | Moderation by staff |
| Contact Us | community/support-pages and app/site-settings, 08 enquiries and tickets | Verified WhatsApp, phone, hours, address and email |
| FAQ | community/support-pages, 08 | Final answers |
| Policies | community/support-pages, Store checks four routes | Legal approval and retention |
| Login/Register | auth, 03 API sessions, recovery, CSRF and ownership | Live verification and reset delivery |
| My Account | auth and account routes, 03 API and signed-in browser sessions | Production session configuration |

## Verification boundaries

Widths in pixels are 360, 390, 430, 768, 1024, 1366, 1440 and 1600. Store checks guest routes including sign-in gates, image decoding, content security policy errors and document overflow. Phase 02 checks 53 photography routes per width. Phase 04, 05 and 08 cover authenticated workflows and automated accessibility checks. New review forms open at all eight widths and submit at 390 and 1440. Feedback with an attachment submits at 390. Phase 03, 06, 07 and 09 backend portions ran against temporary local PostgreSQL schemas. Their full browser suites were not rerun. Type checking, lint and production builds passed. Automated checks do not constitute complete accessibility or device certification.

## Remaining work before launch

1. Finish staff catalogue creation, media, variants and stock workflows beyond current editing and publication controls. Resolve the meeting request for identical Admin and Super Admin access against the original restricted role matrix before changing enforcement. Preserve immutable audit history.
2. Approve the business content and rules above. Configure the actual domain, analytics consent and GA4. Validate each approved campaign, shared gallery and customer journey on staging.
3. Connect durable private S3-compatible storage, test access isolation and restores, and verify the AI and payment providers end to end. Connect email and WhatsApp delivery including staff order alerts, retries and receipt monitoring. Queue creation alone does not confirm delivery.
4. Validate with the client in an approved environment. NODE_ENV=preview intentionally blocks mutations including quotes and login. Use a private writable staging environment for transactional acceptance. No Railway or production deployment was performed in this review.
