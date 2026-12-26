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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 13 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase13_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4323;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-13";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p13@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const custEmail = "cust.p13@example.test";
const custPassword = "Cust" + randomBytes(8).toString("hex") + "5";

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

async function api(route, expected, { method = "GET", body, cookies, csrf, extraHeaders = {}, rawText = false } = {}) {
  const headers = { ...extraHeaders };
  if (method !== "GET" && method !== "HEAD") headers.origin = origin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookies && Object.keys(cookies).length) headers.cookie = cookieHeader(cookies);
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`${origin}/api/v1${route}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : rawText ? await response.text() : await response.json().catch(() => null);
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${typeof payload === "string" ? payload.slice(0, 120) : JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 13 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Devika Rao", email: custEmail, password: custPassword } });
  const custLogin = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const custUser = await db.user.findUniqueOrThrow({ where: { email: custEmail } });

  // 1. Newsletter subscribe & unsubscribe
  const sub = await api("/newsletter/subscribe", 201, { method: "POST", body: { email: "reader.p13@example.test", source: "footer" } });
  assert.equal(sub.payload.status, "SUBSCRIBED");
  await api("/newsletter/unsubscribe", 200, { method: "POST", body: { email: "reader.p13@example.test" } });
  const nlList = await api("/admin/newsletter", 200, { cookies: superLogin.cookies });
  assert.ok(nlList.payload.items.some((i) => i.email === "reader.p13@example.test" && i.status === "UNSUBSCRIBED"));

  // 2. Notifications: in-app delivery, deduplication, consent skip, honest pending email
  const n1 = await api("/admin/notification-deliveries/enqueue", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { userId: custUser.id, recipient: custEmail, template: "order_confirmation", channel: "IN_APP", vars: { orderNumber: "MEM-TEST", total: "₹1,299" }, idempotencyKey: "p13_inapp_1", reason: "Cross-module test" },
  });
  assert.equal(n1.payload.delivery.status, "DELIVERED_IN_APP");
  const n1Dup = await api("/admin/notification-deliveries/enqueue", 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { userId: custUser.id, recipient: custEmail, template: "order_confirmation", channel: "IN_APP", idempotencyKey: "p13_inapp_1", reason: "Duplicate test" },
  });
  assert.equal(n1Dup.payload.replayed, true);

  // Marketing email without opt-in -> SKIPPED_NO_CONSENT
  const nSkip = await api("/admin/notification-deliveries/enqueue", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { userId: custUser.id, recipient: custEmail, template: "promotional_campaign", channel: "EMAIL", vars: { headline: "Autumn" }, idempotencyKey: "p13_mkt_1", reason: "Consent check" },
  });
  assert.equal(nSkip.payload.delivery.status, "SKIPPED_NO_CONSENT");

  // Transactional email without provider credentials -> stays PENDING_PROVIDER honestly
  const nEmail = await api("/admin/notification-deliveries/enqueue", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { userId: custUser.id, recipient: custEmail, template: "password_reset", channel: "EMAIL", idempotencyKey: "p13_email_1", reason: "Provider honesty check" },
  });
  assert.equal(nEmail.payload.delivery.status, "PENDING_PROVIDER");
  const qRes = await api("/admin/notification-deliveries/process-queue", 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
  });
  assert.equal(qRes.payload.emailReady, false);
  assert.ok(qRes.payload.awaitingCredentials >= 1);

  // 3. Cross-module: review approval -> coins + testimonial; dynamic settings -> header/footer
  const fb = await api("/feedback", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { kind: "TESTIMONIAL", rating: 5, subject: "Heirloom album", message: "The archival binding exceeded every expectation we had." },
  });
  await api(`/admin/feedback/${fb.payload.id}/moderate`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { status: "APPROVED", staffResponse: "Thank you!" },
  });
  const wallet = await api("/me/coins", 200, { cookies: custLogin.cookies });
  assert.equal(wallet.payload.wallet.balance, 25);
  const testimonials = await api("/testimonials", 200);
  assert.ok(testimonials.payload.items.some((t) => t.quote.includes("archival binding")));

  // Cross-module: order + coupon + coins -> cancel reverses all three
  await api("/admin/offers", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { title: "P13 Offer", description: "₹50 off", kind: "GENERAL", type: "FLAT", value: 5000, usageLimit: 1, startsAt: new Date(Date.now() - 3600_000).toISOString(), endsAt: new Date(Date.now() + 86_400_000).toISOString(), couponCode: "P13SAVE", reason: "Cross-module test" },
  });
  const frameVar = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-FRM-8X10-WAL" } });
  const cart = await api("/cart/items", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { variantId: frameVar.id, quantity: 1 } });
  const addr = await api("/me/addresses", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Devika", phone: "+91 9123456789", line1: "10 Studio Ave", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  const ord = await api("/checkout", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "p13_ord_" + randomBytes(6).toString("hex") },
    body: { cartVersion: cart.payload.version, addressId: addr.payload.id, deliveryOptionId: "standard", couponCode: "P13SAVE", coinsToRedeem: 20, paymentMethod: "COD", policyAccepted: true },
  });
  await api(`/orders/${ord.payload.orderId}/cancel`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  const afterCancelWallet = await api("/me/coins", 200, { cookies: custLogin.cookies });
  assert.equal(afterCancelWallet.payload.wallet.balance, 25);
  const offerAfter = await db.offer.findFirstOrThrow({ where: { coupons: { some: { code: "P13SAVE" } } } });
  assert.equal(offerAfter.usedCount, 0);

  // Publish live announcement & contact info for storefront screenshot
  await api("/admin/settings", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { announcement: "Approved studio announcement preview — handcrafted keepsakes.", supportEmail: "studio@example.test", isFixture: false, reason: "Test live CMS header/footer" },
  });

  // 4. Full 9-module Analytics & zero PII check + CSV export
  const full = await api("/admin/analytics/full", 200, { cookies: superLogin.cookies });
  const jsonStr = JSON.stringify(full.payload);
  assert.ok(!jsonStr.includes(custEmail), "Analytics must NEVER expose customer email PII");
  assert.ok(!jsonStr.includes("Devika"), "Analytics must NEVER expose customer name PII");
  assert.ok(full.payload.coinLiability.outstandingCoins === 25);
  assert.ok(full.payload.conversion.cartsCreated >= 1);

  const csvRes = await api("/admin/analytics/export", 200, { cookies: superLogin.cookies, rawText: true });
  assert.ok(csvRes.response.headers.get("content-type")?.includes("text/csv"));

  console.info("Phase 13 backend notifications, consent, newsletter, 9-module analytics, zero-PII, dynamic CMS & cross-module consistency passed.");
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

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/", { waitUntil: "networkidle" });
    const annText = await page.textContent(".site-announcement");
    assert.ok(annText?.includes("Approved studio announcement preview"), "Live announcement bar did not render on /");
    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflowHome, false, `Horizontal overflow on / at ${width}px`);
    const axeHome = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    assert.deepEqual(axeHome.violations.map((v) => v.id), [], `Axe violations on / at ${width}px`);

    if (width === 1440) {
      await page.getByRole("button", { name: "Search", exact: true }).click();
      const searchDialog = page.getByRole("dialog", { name: "Search" });
      await searchDialog.getByRole("searchbox").fill("cushion");
      await searchDialog.getByRole("link", { name: "Woven Photo Cushion" }).waitFor();
      await searchDialog.getByRole("button", { name: "Close" }).click();
    }

    if (width === 390 || width === 1440) {
      await page.screenshot({ path: `${output}/home-live-${width}.png`, fullPage: false });
    }

    await page.goto(origin + "/super-admin/login", { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', superEmail);
    await page.fill('input[type="password"]', superPassword);
    await Promise.all([page.waitForURL("**/super-admin"), page.click('button[type="submit"]')]);

    await page.goto(origin + "/admin/analytics", { waitUntil: "networkidle" });
    const overflowAna = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflowAna, false, `Horizontal overflow on /admin/analytics at ${width}px`);
    const axeAna = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    assert.deepEqual(axeAna.violations.map((v) => v.id), [], `Axe violations on /admin/analytics at ${width}px`);

    if (width === 390 || width === 1440) {
      await page.screenshot({ path: `${output}/analytics-full-${width}.png`, fullPage: true });
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: 2, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 13 responsive browser and axe matrix passed across all 8 viewports.");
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
