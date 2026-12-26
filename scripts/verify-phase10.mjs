import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { AxeBuilder } from "@axe-core/playwright";
import { config } from "dotenv";
import { chromium } from "playwright-core";

config({ path: "apps/api/.env" });
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 10 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase10_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4320;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-10";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p10@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const u1Email = "u1.p10@example.test";
const u2Email = "u2.p10@example.test";
const userPassword = "Cust" + randomBytes(8).toString("hex") + "5";

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin,
  MEMENTO_APP_ORIGIN: origin,
  PORT: String(port),
  HOST: "127.0.0.1",
};

const db = new PrismaClient({ datasourceUrl: url.toString() });
let server;
let browser;

async function runNode(args, extraEnv = {}) {
  const child = spawn(process.execPath, args, { env: { ...env, ...extraEnv }, stdio: "inherit" });
  const [status] = await once(child, "exit");
  assert.equal(status, 0, args.join(" "));
}

function parseCookies(response) {
  const jar = {};
  for (const raw of response.headers.getSetCookie()) {
    const first = raw.split(";")[0];
    const idx = first.indexOf("=");
    if (idx > 0) jar[first.slice(0, idx).trim()] = first.slice(idx + 1).trim();
  }
  return jar;
}

function cookieHeader(jar) {
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
}

async function api(route, expected, { method = "GET", body, cookies, csrf, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (method !== "GET" && method !== "HEAD") headers.origin = origin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookies && Object.keys(cookies).length) headers.cookie = cookieHeader(cookies);
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`${origin}/api/v1${route}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 10 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Meera Nair", email: u1Email, password: userPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Arjun Das", email: u2Email, password: userPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: u1Email, password: userPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: u2Email, password: userPassword } });
  const user1 = await db.user.findUniqueOrThrow({ where: { email: u1Email } });

  const frameVar = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-FRM-8X10-WAL" }, include: { product: true } });
  const now = Date.now();
  const inFuture = new Date(now + 48 * 3600_000).toISOString();
  const pastStart = new Date(now - 3600_000).toISOString();

  // 1. Seed diverse promotional campaigns via protected Admin API
  // Flash sale (no coin stacking)
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: {
      title: "Weekend Linen Flash", description: "Limited-time 15% off studio frames & keepsakes.",
      kind: "FLASH_SALE", type: "PERCENTAGE", value: 15, maxDiscountMinor: 30000,
      allowCoinStacking: false, isFlashSale: true, bannerHeadline: "48-Hour Studio Flash Sale",
      startsAt: pastStart, endsAt: inFuture, couponCode: "FLASH15", fixture: true, reason: "Seed flash sale",
    },
  });
  // Customer-specific offer for user1 only
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: {
      title: "VIP Courtesy Credit", description: "Exclusive flat ₹100 courtesy discount.",
      kind: "CUSTOMER_SPECIFIC", type: "FLAT", value: 10000, customerIds: [user1.id],
      startsAt: pastStart, endsAt: inFuture, couponCode: "VIPONLY", fixture: true, reason: "Seed VIP offer",
    },
  });
  // Single-use global limited coupon for race test
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: {
      title: "First Come Gift", description: "Single redemption offer.",
      kind: "GENERAL", type: "FLAT", value: 10000, usageLimit: 1, perUserLimit: 1,
      startsAt: pastStart, endsAt: inFuture, couponCode: "ONEONLY", fixture: true, reason: "Race test coupon",
    },
  });
  // Expired offer
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: {
      title: "Past Festival Offer", description: "Expired offer.",
      kind: "FESTIVAL", type: "PERCENTAGE", value: 20,
      startsAt: new Date(now - 72 * 3600_000).toISOString(), endsAt: new Date(now - 3600_000).toISOString(),
      couponCode: "EXPIRED20", fixture: true, reason: "Expiry verification",
    },
  });
  // Category-specific offer targeting frameVar's category
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: {
      title: "Photo Frames Special", description: "10% off photo frames category.",
      kind: "CATEGORY", type: "PERCENTAGE", value: 10, categoryIds: [frameVar.product.categoryId],
      startsAt: pastStart, endsAt: inFuture, couponCode: "FRAMES10", fixture: true, reason: "Category test",
    },
  });

  // Public offers exclude VIPONLY for anonymous & user2, include for user1
  const pubOffers = await api("/offers", 200);
  assert.ok(!pubOffers.payload.items.some((o) => o.couponCodes.includes("VIPONLY")));
  const u1Offers = await api("/offers", 200, { cookies: c1.cookies });
  assert.ok(u1Offers.payload.items.some((o) => o.couponCodes.includes("VIPONLY")));

  // 2. Cart & stacking + eligibility checks
  await api("/admin/rewards/wallets/" + user1.id + "/adjust", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 100, reason: "Stacking test coins", idempotencyKey: "p10_coins_" + randomBytes(4).toString("hex") },
  });
  const cart1 = await api("/cart/items", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { variantId: frameVar.id, quantity: 1 } });
  const cart2 = await api("/cart/items", 201, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { variantId: frameVar.id, quantity: 1 } });
  const addr1 = await api("/me/addresses", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Meera", phone: "+91 9000011111", line1: "1 Park Rd", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  const addr2 = await api("/me/addresses", 201, {
    method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Arjun", phone: "+91 9000022222", line1: "2 Park Rd", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });

  // Expired coupon rejected
  const expQuote = await api("/cart/quote", 200, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { couponCode: "EXPIRED20" } });
  assert.equal(expQuote.payload.coupon.applied, false);

  // VIPONLY rejected for user2
  const vipBad = await api("/cart/quote", 200, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { couponCode: "VIPONLY" } });
  assert.equal(vipBad.payload.coupon.applied, false);

  // FLASH15 forbids coin stacking
  const stackBlock = await api("/cart/quote", 200, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { couponCode: "FLASH15", coinsToRedeem: 20 } });
  assert.equal(stackBlock.payload.coupon.applied, true);
  assert.equal(stackBlock.payload.coinsApplied, 0);
  await api("/checkout", 422, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "p10_nostack_" + randomBytes(4).toString("hex") },
    body: { cartVersion: cart1.payload.version, addressId: addr1.payload.id, deliveryOptionId: "standard", couponCode: "FLASH15", coinsToRedeem: 20, paymentMethod: "COD", policyAccepted: true },
  });

  // 3. Concurrent single-use coupon race across 2 users (usageLimit: 1)
  const [race1, race2] = await Promise.all([
    fetch(`${origin}/api/v1/checkout`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie: cookieHeader(c1.cookies), "X-CSRF-Token": c1.cookies.memento_csrf, "Idempotency-Key": "p10_r1_" + randomBytes(4).toString("hex") },
      body: JSON.stringify({ cartVersion: cart1.payload.version, addressId: addr1.payload.id, deliveryOptionId: "standard", couponCode: "ONEONLY", paymentMethod: "COD", policyAccepted: true }),
    }),
    fetch(`${origin}/api/v1/checkout`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie: cookieHeader(c2.cookies), "X-CSRF-Token": c2.cookies.memento_csrf, "Idempotency-Key": "p10_r2_" + randomBytes(4).toString("hex") },
      body: JSON.stringify({ cartVersion: cart2.payload.version, addressId: addr2.payload.id, deliveryOptionId: "standard", couponCode: "ONEONLY", paymentMethod: "COD", policyAccepted: true }),
    }),
  ]);
  const rStatuses = [race1.status, race2.status];
  assert.equal(rStatuses.filter((s) => s === 201).length, 1, `Expected 1 coupon race win, got ${rStatuses}`);

  // Cancel winning order & confirm PromotionRedemption reversed
  const winnerPayload = race1.status === 201 ? await race1.json() : await race2.json();
  const winnerSession = race1.status === 201 ? c1 : c2;
  await api(`/orders/${winnerPayload.orderId}/cancel`, 200, { method: "POST", cookies: winnerSession.cookies, csrf: winnerSession.cookies.memento_csrf });
  const offerRow = await db.offer.findFirstOrThrow({ where: { coupons: { some: { code: "ONEONLY" } } } });
  assert.equal(offerRow.usedCount, 0);

  // 4. Referrals (self-referral, apply, duplicate block)
  const ref1 = await api("/me/referrals", 200, { cookies: c1.cookies });
  await api("/me/referrals/apply", 422, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { code: ref1.payload.referralCode } });
  await api("/me/referrals/apply", 201, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { code: ref1.payload.referralCode } });
  await api("/me/referrals/apply", 409, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { code: ref1.payload.referralCode } });

  // 5. Loyalty config & birthday claim once per year
  const todayIso = new Date().toISOString().slice(0, 10);
  await api("/me/loyalty/dates", 200, { method: "PATCH", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { birthDate: todayIso } });
  const bdayClaim = await api("/me/loyalty/claim/BIRTHDAY", 200, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });
  assert.equal(bdayClaim.payload.coinsAwarded, 50);
  await api("/me/loyalty/claim/BIRTHDAY", 409, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });

  // 6. Real highlights + consent-filtered abandoned carts
  const highlights = await api("/marketing/highlights", 200, { cookies: c1.cookies });
  assert.ok(highlights.payload.newArrivals.length > 0);
  const abandoned = await api("/admin/marketing/abandoned-carts", 200, { cookies: superLogin.cookies });
  assert.ok(Array.isArray(abandoned.payload.items));

  const auditCount = await db.adminActivityLog.count({ where: { module: "marketing-offers" } });
  assert.ok(auditCount >= 5, `Expected >= 5 offer audit logs, got ${auditCount}`);

  console.info("Phase 10 backend offers, scoping, expiry, stacking, race coupon, reversal, referrals, loyalty, highlights & audit passed.");
}

async function verifyBrowser() {
  const executablePath = process.env.BROWSER_PATH ?? [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find((candidate) => existsSync(candidate));
  assert.ok(executablePath, "No Chrome/Edge executable found; set BROWSER_PATH.");

  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ executablePath });
  const results = [];
  const routes = [
    { path: "/offers", shot: "offers" },
    { path: "/account/referrals", shot: "referrals-loyalty" },
    { path: "/", shot: "home-offers" },
  ];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/login", { waitUntil: "networkidle" });
    await page.fill("#login-email", u1Email);
    await page.fill("#login-password", userPassword);
    await Promise.all([page.waitForURL("**/account"), page.click('button[type="submit"]')]);

    for (const item of routes) {
      await page.goto(origin + item.path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${item.path} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${item.path} at ${width}px`);

      if ((width === 390 || width === 1440) && ["offers", "referrals-loyalty"].includes(item.shot)) {
        await page.screenshot({ path: `${output}/${item.shot}-${width}.png`, fullPage: true });
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 10 responsive browser and axe matrix passed across all 8 viewports.");
}

try {
  await db.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  await runNode(["node_modules/prisma/build/index.js", "migrate", "deploy", "--schema", "apps/api/prisma/schema.prisma"]);
  server = spawn(process.execPath, ["apps/api/dist/server.js"], { env, stdio: "inherit" });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${origin}/api/v1/health/live`);
      if (response.ok) break;
    } catch { /* wait */ }
    await setTimeout(250);
  }
  await verifyBackend();
  await verifyBrowser();
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
  await db.$disconnect();
}
