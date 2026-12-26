import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { AxeBuilder } from "@axe-core/playwright";
import { config } from "dotenv";
import { chromium } from "playwright-core";
import sharp from "sharp";

config({ path: "apps/api/.env" });
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 07 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase07_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4317;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-07";
const uploadDir = path.resolve(output, "private-uploads");
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p7@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const custEmail = "cust.p7@example.test";
const cust2Email = "cust2.p7@example.test";
const custPassword = "Cust" + randomBytes(8).toString("hex") + "5";

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin,
  MEMENTO_APP_ORIGIN: origin,
  MEMENTO_PRIVATE_UPLOAD_DIR: uploadDir,
  AI_IMAGE_PROVIDER: "none",
  OPENAI_API_KEY: "",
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
  const payload = response.status === 204 ? null : response.headers.get("content-type")?.includes("json") ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${Buffer.isBuffer(payload) ? "[bin]" : JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 07 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  const cfg = await api("/studio/config", 200);
  assert.equal(cfg.payload.productTypes.length, 12);
  assert.equal(cfg.payload.examplePrompts.length, 5);
  assert.equal(cfg.payload.liveAiConfigured, false);
  assert.equal(cfg.payload.localEditingReady, true);

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Studio User", email: custEmail, password: custPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Other User", email: cust2Email, password: custPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: custPassword } });
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });

  const highBuf = await sharp({ create: { width: 1400, height: 1700, channels: 3, background: { r: 220, g: 205, b: 190 } } }).jpeg().toBuffer();
  const lowBuf = await sharp({ create: { width: 400, height: 400, channels: 3, background: { r: 210, g: 195, b: 180 } } }).jpeg().toBuffer();
  const highUpload = await api("/uploads", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "high.jpg", dataBase64: highBuf.toString("base64"), purpose: "ai_input" } });
  const lowUpload = await api("/uploads", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "low.jpg", dataBase64: lowBuf.toString("base64"), purpose: "ai_input" } });

  // 1. Consent required
  await api("/studio/generate", 422, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "stu_noconsent_1" },
    body: { productType: "photo-frame", operation: "enhance", style: "Editorial warm film", inputUploadId: highUpload.payload.id, consentAccepted: false },
  });

  // 2. Content safety block
  await api("/studio/generate", 422, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "stu_unsafe_1" },
    body: { productType: "photo-frame", operation: "text_to_image", prompt: "generate explicit nsfw image", style: "Editorial warm film", consentAccepted: true },
  });

  // 3. Honest 503 when external AI provider is unconfigured
  await api("/studio/generate", 503, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "stu_ext_1" },
    body: { productType: "photo-frame", operation: "text_to_image", prompt: "Golden wedding frame", style: "Muted gold heirloom", consentAccepted: true },
  });

  // 4. Local sharp enhancement (PASSED print check) + replay
  const frameVar = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-FRM-8X10-WAL" } });
  const enhKey = "stu_enh_" + randomBytes(6).toString("hex");
  const enh = await api("/studio/generate", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": enhKey },
    body: { productType: "photo-frame", operation: "enhance", style: "Editorial warm film", inputUploadId: highUpload.payload.id, consentAccepted: true, variantId: frameVar.id },
  });
  assert.equal(enh.payload.design.printCheckStatus, "PASSED");
  const enhReplay = await api("/studio/generate", 200, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": enhKey },
    body: { productType: "photo-frame", operation: "enhance", style: "Editorial warm film", inputUploadId: highUpload.payload.id, consentAccepted: true, variantId: frameVar.id },
  });
  assert.equal(enhReplay.payload.replayed, true);

  // 5. Private ownership on generated design
  await api(`/studio/designs/${enh.payload.design.id}/file`, 401);
  await api(`/studio/designs/${enh.payload.design.id}/file`, 404, { cookies: c2.cookies });
  const fileRes = await api(`/studio/designs/${enh.payload.design.id}/file`, 200, { cookies: c1.cookies });
  assert.equal(fileRes.response.headers.get("cache-control"), "private, no-store");
  assert.equal(fileRes.response.headers.get("x-content-type-options"), "nosniff");

  // 6. Low-res edit fails print check & blocked from cart
  const lowEnh = await api("/studio/generate", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "stu_low_" + randomBytes(6).toString("hex") },
    body: { productType: "photo-frame", operation: "crop_resize", style: "Editorial warm film", inputUploadId: lowUpload.payload.id, consentAccepted: true, variantId: frameVar.id },
  });
  assert.equal(lowEnh.payload.design.printCheckStatus, "FAILED");
  await api("/cart/items", 422, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { variantId: frameVar.id, quantity: 1, generatedDesignId: lowEnh.payload.design.id },
  });

  // 7. PASSED generated design added to cart & frozen in OrderItem snapshot
  const cart = await api("/cart/items", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { variantId: frameVar.id, quantity: 1, generatedDesignId: enh.payload.design.id },
  });
  const addr = await api("/me/addresses", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Studio User", phone: "+91 9999988888", line1: "12 Art Street", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  const order = await api("/checkout", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "chk_stu_" + randomBytes(6).toString("hex") },
    body: { cartVersion: cart.payload.version, addressId: addr.payload.id, deliveryOptionId: "standard", paymentMethod: "COD", policyAccepted: true },
  });
  const orderRow = await db.order.findUniqueOrThrow({ where: { id: order.payload.orderId }, include: { items: true } });
  assert.equal(orderRow.items[0].customisationSnapshot.type, "generated_design");
  assert.equal(orderRow.items[0].customisationSnapshot.generatedDesignId, enh.payload.design.id);

  // 8. Admin settings, quota enforcement (429) & append-only audit
  await api("/admin/studio/settings", 403, { cookies: c1.cookies });
  await api("/admin/studio/settings", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { enabledOps: ["crop_resize", "enhance", "text_to_image"], styles: ["Editorial warm film"], maxPerUserDay: 2, maxGlobalDay: 100, safetyEnabled: true, reason: "Lower quota for test" },
  });
  await api("/studio/generate", 429, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "stu_quota_" + randomBytes(6).toString("hex") },
    body: { productType: "photo-frame", operation: "enhance", style: "Editorial warm film", inputUploadId: highUpload.payload.id, consentAccepted: true },
  });
  const reqs = await api("/admin/studio/requests", 200, { cookies: superLogin.cookies });
  assert.ok(reqs.payload.items.length >= 3);
  const auditCount = await db.adminActivityLog.count({ where: { module: "ai-studio" } });
  assert.equal(auditCount, 1);

  console.info("Phase 07 backend studio, safety, quotas, honest 503, private ownership, cart/order snapshot and admin audit passed.");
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

    await page.goto(origin + "/login", { waitUntil: "networkidle" });
    await page.fill("#login-email", custEmail);
    await page.fill("#login-password", custPassword);
    await Promise.all([page.waitForURL("**/account"), page.click('button[type="submit"]')]);

    await page.goto(origin + "/studio", { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `Horizontal overflow on /studio at ${width}px`);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on /studio at ${width}px`);

    if (width === 390 || width === 1440) {
      await page.screenshot({ path: `${output}/_studio-${width}.png`, fullPage: true });
    }
    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: 1, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 07 responsive browser and axe matrix passed across all 8 viewports.");
}

try {
  await mkdir(uploadDir, { recursive: true });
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
  await rm(uploadDir, { recursive: true, force: true }).catch(() => {});
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
  await db.$disconnect();
}
