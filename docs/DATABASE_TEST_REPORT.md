# THE MEMENTO — Database Test Report

**Date:** 2026-12-28  
**PostgreSQL:** Local cluster (`127.0.0.1:55483`) using isolated per-run schemas (`phaseXX_test_<hex>`)  
**Schema:** `apps/api/prisma/schema.prisma` (**75 models**, **12 migrations**)

## 1. Schema & Migration Checks
| Command | Result | Details |
|---|---|---|
| `npm exec -w @memento/api -- prisma validate` | **PASS** | `The schema at prisma\schema.prisma is valid` |
| `npm exec -w @memento/api -- prisma migrate status` | **PASS** | `12 migrations found in prisma/migrations` — `Database schema is up to date!` |
| `docs/DATA_DICTIONARY.md` generator | **PASS** | All `75` Prisma models documented directly from `schema.prisma` |

## 2. Isolated-Schema Transactional, Concurrency & Security Suites
| Suite | Exit | Key Database & Concurrency Checks Verified |
|---|---|---|
| `npm run test:phase04` | `0` (**PASS**) | Products, categories, variants, inventory, wishlist, uploads SHA-256/dimensions, print checks, RBAC, audit, 8 viewports |
| `npm run test:phase05` | `0` (**PASS**) | Cart, quote, COD checkout, idempotency keys, duplicate webhooks, stock reservation/release, `Order` total CHECK, refunds, RBAC, 8 viewports |
| `npm run test:phase06` | `0` (**PASS**) | Photography services/packages, concurrent booking conflict locks, pending holds/expiry, enquiries, RBAC, audit, 8 viewports |
| `npm run test:phase09` | `0` (**PASS**) | Append-only wallet ledger, FEFO expiry protection, concurrent wallet debit race, Watch & Earn `playbackToken`, 5 games, `410` expired game session, `403` disabled game mid-flight, checkout redemption/reversal, report CSV, review rewards, wallet isolation, 8 viewports |
| `npm run test:phase10` | `0` (**PASS**) | Offers/coupons scoping, expiry, stacking, concurrent coupon limit race, reversal, referrals (`no_self_referral` CHECK), loyalty, audit, 8 viewports |
| `npm run test:phase13` | `0` (**PASS**) | Newsletter consent/opt-out, notification idempotency & `SKIPPED_NO_CONSENT`, honest `PENDING_PROVIDER`, 9-module zero-PII internal analytics, CSV export, dynamic CMS, cross-module order/coupon/coin reversal, 8 viewports |

## 3. Unverified External Provider Flows
- Live Razorpay payment/refund webhook confirmation against gateway servers (`D07`).
- Live S3-compatible object upload/presigned retrieval (`@aws-sdk/client-s3` adapter & credentials pending).
- Live OpenAI image generation (`D10`).
- Live Email / WhatsApp outbound HTTP delivery (`D13`).
- Automated scheduled Railway Postgres backup restore drill (requires Railway staging/production operator access).
