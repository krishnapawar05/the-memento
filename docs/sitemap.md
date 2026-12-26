# Website sitemap

**Status: proposed routes.** PRD §§3, 5–10, 12. The header, footer, breadcrumbs and account navigation are shared. Public marketing URLs are indexable when published. Private access is enforced by the API, including when a route is entered directly.

## Customer and public

| Page | Proposed route | Access / primary flow |
| --- | --- | --- |
| Home | `/` | Public. Editorial hero → services, featured products, offers, gallery and approved testimonials |
| About Us | `/about` | Public. Brand story, team and studio |
| Photography Services | `/photography` | Public. Service categories and package discovery |
| Service Details and booking | `/photography/:serviceSlug`, `/photography/:serviceSlug/book` | Public details; sign-in before committing booking, subject to D08 |
| Portfolio | `/portfolio`, `/portfolio/:projectSlug` | Public category and project views |
| Gallery | `/gallery`, `/gallery/:albumSlug` | Public albums, filtering, lightbox; optional videos if enabled |
| Private shared gallery | `/gallery/share/:token` | Expiring grant, no indexing; view/download scope enforced |
| Shop | `/shop`, `/shop/category/:categorySlug`, `/shop/compare` | Public catalogue, filters, search, sort, compare and discovery |
| Product Details | `/shop/products/:productSlug` | Public imagery, variants, pricing, reviews and related products |
| AI Product Studio | `/studio`, `/studio/designs/:designId` | Public entry; sign-in for uploads, generation, saved design and purchase |
| Customisation | `/shop/products/:productSlug/customise` | Variant, photo, text and preview; sign-in for persisted design/upload |
| Offers | `/offers` | Public active promotions and published coupon terms |
| Rewards | `/rewards` | Public programme overview; account for balance/redemption |
| Games | `/rewards/games`, `/rewards/games/:gameSlug` | Discovery with sign-in for eligible play |
| Watch & Earn | `/rewards/watch`, `/rewards/watch/:campaignId` | Discovery with sign-in for eligible watch session |
| Cart | `/cart` | Customer cart editing; guest persistence or merge policy pending D06 |
| Checkout | `/checkout` | Customer address, delivery, redeem/apply, review and gateway handoff |
| Payment Status | `/payment/:reference` | Owned reference. Display verified pending/success/failure and allowed retry |
| Login/Register | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Session onboarding and recovery |
| My Account | `/account`, `/account/addresses`, `/account/settings` | Profile, addresses, preferences, loyalty and eligible referrals |
| My Orders | `/account/orders`, `/account/orders/:id` | History, tracking, receipts, purchase-related review or complaint |
| My Bookings | `/account/bookings`, `/account/bookings/:id` | History, status, payment and enquiry |
| My Gallery | `/account/gallery`, `/account/gallery/:id` | Authorised albums, uploads, saved photos, downloads |
| My Coins | `/account/coins` | Balance, earned/redeemed/expired coins and ledger |
| Wishlist | `/account/wishlist` | Saved products |
| Feedback & Reviews | `/feedback`, `/account/reviews` | Submission, subject selection and moderation state |
| Contact and support | `/contact`, `/account/support`, `/account/support/:id` | Contact/WhatsApp/business info and owned tickets |
| FAQ | `/faq` | Published questions and answers |
| Policies | `/policies/privacy`, `/policies/terms`, `/policies/shipping`, `/policies/refunds` | Approved published policies |

## Operational and governance portals

Paths in a row represent list/detail/editor views where the workflow requires them. Super Admin can use the operational routes subject to the same domain rules.

| Area | Routes |
| --- | --- |
| Dashboard | `/admin` |
| Products, inventory and categories | `/admin/products`, `/admin/products/:id`, `/admin/inventory`, `/admin/categories` |
| Orders and fulfilment | `/admin/orders`, `/admin/orders/:id` |
| Photography | `/admin/photography/services`, `/admin/photography/packages`, `/admin/photography/availability`, `/admin/bookings`, `/admin/bookings/:id` |
| Galleries and portfolio | `/admin/galleries`, `/admin/galleries/:id`, `/admin/portfolio` |
| Customers, contacts and support | `/admin/customers`, `/admin/customers/:id`, `/admin/enquiries`, `/admin/support` |
| Reviews and feedback | `/admin/reviews`, `/admin/feedback` |
| Coupons and offers | `/admin/offers`, `/admin/coupons` |
| Reward coins, video and games | `/admin/rewards/wallets`, `/admin/rewards/activities`, `/admin/rewards/videos`, `/admin/rewards/games` |
| AI product generator | `/admin/studio/settings`, `/admin/studio/requests` |
| Content and website settings | `/admin/content/home`, `/admin/content/banners`, `/admin/content/testimonials`, `/admin/content/faq`, `/admin/content/pages`, `/admin/settings` |
| Payments and refunds | `/admin/payments`, `/admin/refunds` |
| Reports and notifications | `/admin/reports`, `/admin/notifications` |
| Super Admin overview | `/super-admin` |
| Staff and access | `/super-admin/admins`, `/super-admin/roles` |
| Activity history and security | `/super-admin/activity`, `/super-admin/activity/:id`, `/super-admin/security-events` |
| Approvals and configuration | `/super-admin/approvals`, `/super-admin/configuration` |
| Cross-system reports | `/super-admin/reports` |
