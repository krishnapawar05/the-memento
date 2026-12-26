import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { AxeBuilder } from "@axe-core/playwright";
import { config } from "dotenv";
import { chromium } from "playwright-core";

config({ path: "apps/api/.env" });
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 05 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase05_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4315;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-05";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const webhookSecret = "whsec_test_" + randomBytes(12).toString("hex");
const superEmail = "superadmin.p5@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const custEmail = "cust.p5@example.test";
const cust2Email = "cust2.p5@example.test";
const custPassword = "Cust" + randomBytes(8).toString("hex") + "5";

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin,
  MEMENTO_APP_ORIGIN: origin,
  MEMENTO_ENABLE_COD: "true",
  RAZORPAY_WEBHOOK_SECRET: webhookSecret,
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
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

async function api(route, expected, { method = "GET", body, rawBody, cookies, csrf, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (method !== "GET" && method !== "HEAD" && !route.startsWith("/webhooks/")) headers.origin = origin;
  if (body !== undefined || rawBody !== undefined) headers["Content-Type"] = "application/json";
  if (cookies && Object.keys(cookies).length) headers.cookie = cookieHeader(cookies);
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`${origin}/api/v1${route}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json();
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

let seededOrderId = "";
let seededPaymentRef = "";

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 05 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  // Seed test coupon SAVE10 (10% off, min ₹1,000, max ₹500).
  const offer = await db.offer.create({
    data: {
      title: "10% welcome offer",
      description: "Test-only offer fixture",
      type: "PERCENTAGE",
      value: 10,
      minSubtotalMinor: 100000,
      maxDiscountMinor: 50000,
      startsAt: new Date(Date.now() - 86400_000),
      endsAt: new Date(Date.now() + 86400_000),
      fixture: true,
    },
  });
  await db.coupon.create({ data: { offerId: offer.id, code: "SAVE10" } });

  const opts = await api("/checkout/options", 200);
  assert.equal(opts.payload.razorpayConfigured, false);
  assert.equal(opts.payload.codEnabled, true);

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Buyer One", email: custEmail, password: custPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Buyer Two", email: cust2Email, password: custPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: custPassword } });

  const frame = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-FRM-8X10-WAL" }, include: { inventory: true } });
  const oos = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-CNV-24X36-NAT" } });

  // 1. Cart & stock checks
  await api("/cart", 401);
  await api("/cart/items", 409, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { variantId: oos.id, quantity: 1 } });
  const added = await api("/cart/items", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { variantId: frame.id, quantity: 2 } });
  assert.equal(added.payload.subtotalMinor, 259800);

  // 2. Server quote with coupon
  const quote = await api("/cart/quote", 200, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { deliveryOptionId: "standard", couponCode: "save10" } });
  assert.equal(quote.payload.coupon.applied, true);
  assert.equal(quote.payload.discountMinor, 25980);
  assert.equal(quote.payload.coinDiscountMinor, 0);

  // 3. Address + honest gateway gating (Razorpay unconfigured -> 503)
  const addr = await api("/me/addresses", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Buyer One", phone: "+91 9999988888", line1: "10 Park Street", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  await api("/checkout", 503, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "online_unconfigured_1" },
    body: { cartVersion: quote.payload.cartVersion, addressId: addr.payload.id, deliveryOptionId: "standard", paymentMethod: "UPI", policyAccepted: true },
  });

  // 4. COD Checkout + Idempotency + Inventory Reservation
  const chkKey = "chk_verify_" + randomBytes(6).toString("hex");
  const orderRes = await api("/checkout", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": chkKey },
    body: { cartVersion: quote.payload.cartVersion, addressId: addr.payload.id, deliveryOptionId: "standard", couponCode: "SAVE10", paymentMethod: "COD", policyAccepted: true },
  });
  seededOrderId = orderRes.payload.orderId;
  seededPaymentRef = orderRes.payload.paymentReference;
  assert.equal(orderRes.payload.orderStatus, "CONFIRMED");
  assert.equal(orderRes.payload.paymentStatus, "PENDING");

  const replay = await api("/checkout", 200, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": chkKey },
    body: { cartVersion: quote.payload.cartVersion, addressId: addr.payload.id, deliveryOptionId: "standard", couponCode: "SAVE10", paymentMethod: "COD", policyAccepted: true },
  });
  assert.equal(replay.payload.replayed, true);
  assert.equal(replay.payload.orderId, seededOrderId);

  const invAfterReserve = await db.inventory.findUniqueOrThrow({ where: { variantId: frame.id } });
  assert.equal(invAfterReserve.reserved, 2);

  // Ownership checks (IDOR protection)
  await api(`/orders/${seededOrderId}`, 404, { cookies: c2.cookies });
  await api(`/orders/${seededOrderId}/receipt`, 404, { cookies: c2.cookies });
  await api(`/payment-intents/${seededPaymentRef}`, 404, { cookies: c2.cookies });
  await api(`/orders/${seededOrderId}/cancel`, 404, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf });

  // Cancel releases reservation cleanly
  await api(`/orders/${seededOrderId}/cancel`, 200, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });
  const invAfterCancel = await db.inventory.findUniqueOrThrow({ where: { variantId: frame.id } });
  assert.equal(invAfterCancel.reserved, 0);

  // 5. Webhook signature verification, capture settlement, replay deduplication & refunds
  // (Create a second COD order then attach a synthetic providerOrderId solely to exercise HMAC webhook & refund logic.)
  const cart2 = await api("/cart/items", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { variantId: frame.id, quantity: 1 } });
  const order2 = await api("/checkout", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "chk_wh_" + randomBytes(6).toString("hex") },
    body: { cartVersion: cart2.payload.version, addressId: addr.payload.id, deliveryOptionId: "standard", paymentMethod: "COD", policyAccepted: true },
  });
  const intent2 = await db.paymentIntent.findUniqueOrThrow({ where: { orderId: order2.payload.orderId } });
  const rzpOrderId = "order_test_" + randomBytes(6).toString("hex");
  const rzpPaymentId = "pay_test_" + randomBytes(6).toString("hex");
  await db.paymentIntent.update({ where: { id: intent2.id }, data: { provider: "RAZORPAY", providerOrderId: rzpOrderId, status: "PENDING" } });
  await db.order.update({ where: { id: order2.payload.orderId }, data: { orderStatus: "PENDING_CONFIRMATION", paymentStatus: "PENDING" } });

  const whPayload = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: rzpPaymentId, order_id: rzpOrderId, amount: intent2.amountMinor, currency: "INR", method: "upi" } } },
  });
  const badSigRes = await api("/webhooks/razorpay", 400, {
    method: "POST", rawBody: whPayload, extraHeaders: { "x-razorpay-signature": "deadbeef", "x-razorpay-event-id": "evt_bad_1" },
  });
  assert.ok(badSigRes);

  const validSig = createHmac("sha256", webhookSecret).update(whPayload).digest("hex");
  const wh1 = await api("/webhooks/razorpay", 200, {
    method: "POST", rawBody: whPayload, extraHeaders: { "x-razorpay-signature": validSig, "x-razorpay-event-id": "evt_cap_1" },
  });
  assert.equal(wh1.payload.duplicate, false);

  const whDup = await api("/webhooks/razorpay", 200, {
    method: "POST", rawBody: whPayload, extraHeaders: { "x-razorpay-signature": validSig, "x-razorpay-event-id": "evt_cap_1" },
  });
  assert.equal(whDup.payload.duplicate, true);

  const settledOrder = await db.order.findUniqueOrThrow({ where: { id: order2.payload.orderId } });
  assert.equal(settledOrder.paymentStatus, "PAID");
  assert.equal(settledOrder.orderStatus, "CONFIRMED");
  const invSettled = await db.inventory.findUniqueOrThrow({ where: { variantId: frame.id } });
  assert.equal(invSettled.onHand, frame.inventory.onHand - 1);
  assert.equal(invSettled.reserved, 0);

  // 6. Admin order status, reconciliation & refund workflows + RBAC + audit
  await api("/admin/orders", 403, { cookies: c1.cookies });
  await api("/admin/payments/reconciliation", 403, { cookies: c1.cookies });

  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  await api(`/admin/orders/${settledOrder.id}/status`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { orderStatus: "SHIPPED", note: "Dispatched via courier", trackingRef: "TRK12345" },
  });
  const recon = await api("/admin/payments/reconciliation", 200, { cookies: superLogin.cookies });
  assert.equal(recon.payload.paidOrders, 1);

  const paymentRow = await db.payment.findUniqueOrThrow({ where: { providerPaymentId: rzpPaymentId } });
  const refKey = "ref_test_" + randomBytes(6).toString("hex");
  const partialAmt = 50000;
  await api("/admin/refunds", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { paymentId: paymentRow.id, amountMinor: partialAmt, reason: "Partial goodwill refund", requestKey: refKey },
  });
  // Replay same requestKey -> 200, no double refund!
  await api("/admin/refunds", 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { paymentId: paymentRow.id, amountMinor: partialAmt, reason: "Partial goodwill refund", requestKey: refKey },
  });
  // Exceed remaining -> 422
  await api("/admin/refunds", 422, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { paymentId: paymentRow.id, amountMinor: paymentRow.amountMinor, reason: "Over refund", requestKey: "ref_over_" + randomBytes(6).toString("hex") },
  });
  // Remaining refund -> REFUNDED
  await api("/admin/refunds", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { paymentId: paymentRow.id, amountMinor: paymentRow.amountMinor - partialAmt, reason: "Final refund", requestKey: "ref_fin_" + randomBytes(6).toString("hex") },
  });
  const refundedOrder = await db.order.findUniqueOrThrow({ where: { id: settledOrder.id } });
  assert.equal(refundedOrder.paymentStatus, "REFUNDED");

  // Keep a live item in c1's cart for browser checkout screenshot checks.
  await api("/cart/items", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { variantId: frame.id, quantity: 1 } });

  console.info("Phase 05 backend cart, quote, COD checkout, idempotency, webhooks, stock, RBAC and refunds passed.");
}

async function verifyBrowser() {
  const executablePath = process.env.BROWSER_PATH ?? [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find((candidate) => existsSync(candidate));
  assert.ok(executablePath, "No Chrome/Edge executable found; set BROWSER_PATH.");

  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ executablePath });
  const routes = [
    "/cart",
    "/checkout",
    `/payment/${seededPaymentRef}`,
    "/account/orders",
    `/account/orders/${seededOrderId}`,
  ];
  const results = [];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/login", { waitUntil: "networkidle" });
    await page.fill("#login-email", custEmail);
    await page.fill("#login-password", custPassword);
    await Promise.all([page.waitForURL("**/account"), page.click('button[type="submit"]')]);

    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${route} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${route} at ${width}px`);
      if (width === 390 || width === 1440) {
        if (["/cart", "/checkout", "/account/orders"].includes(route)) {
          await page.screenshot({ path: `${output}/${route.replace(/[/?=&]/g, "_")}-${width}.png`, fullPage: true });
        }
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 05 responsive browser and axe matrix passed across all 8 viewports.");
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
