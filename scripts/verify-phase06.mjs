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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 06 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase06_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4316;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-06";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p6@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const custEmail = "cust.p6@example.test";
const cust2Email = "cust2.p6@example.test";
const custPassword = "Cust" + randomBytes(8).toString("hex") + "5";

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin,
  MEMENTO_APP_ORIGIN: origin,
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  PORT: String(port),
  HOST: "127.0.0.1",
};

const db = new PrismaClient({ datasourceUrl: url.toString() });
let server;
let browser;
let seededBookingId = "";

function futureDate(days) {
  return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
}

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

async function rawFetch(route, { method = "GET", body, cookies, csrf, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (method !== "GET" && method !== "HEAD") headers.origin = origin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookies && Object.keys(cookies).length) headers.cookie = cookieHeader(cookies);
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`${origin}/api/v1${route}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json();
  return { status: response.status, payload, cookies: parseCookies(response) };
}

async function api(route, expected, opts = {}) {
  const res = await rawFetch(route, opts);
  assert.equal(res.status, expected, `${opts.method ?? "GET"} ${route}: expected ${expected}, got ${res.status} -> ${JSON.stringify(res.payload)}`);
  return res;
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 06 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed.ts"]);

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Client One", email: custEmail, password: custPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Client Two", email: cust2Email, password: custPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: custPassword } });
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });

  // 1. Invalid past date rejected
  await api("/bookings/availability?serviceSlug=weddings&date=2020-01-01", 422);
  const d1 = futureDate(5);
  const d2 = futureDate(6);
  const d3 = futureDate(7);
  const avail = await api(`/bookings/availability?serviceSlug=weddings&date=${d1}`, 200);
  assert.equal(avail.payload.slots.length, 3);
  assert.ok(avail.payload.slots.every((s) => s.available));

  // 2. Concurrent double-booking race test (exact same date + slot fired simultaneously!)
  const baseBody = {
    serviceSlug: "weddings", packageSlug: "sample-session", addOnSlugs: ["extra-coverage"],
    slotDate: d1, startTime: "09:00", eventLocation: "Bangalore Courtyard",
    requirements: "Candid ceremony coverage", customerName: "Client One",
    customerEmail: custEmail, customerPhone: "+91 9876543210", paymentMode: "ADVANCE", referenceUploadIds: [],
  };
  const [raceA, raceB] = await Promise.all([
    rawFetch("/bookings", { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, extraHeaders: { "Idempotency-Key": "race_a_" + randomBytes(6).toString("hex") }, body: baseBody }),
    rawFetch("/bookings", { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, extraHeaders: { "Idempotency-Key": "race_b_" + randomBytes(6).toString("hex") }, body: { ...baseBody, customerName: "Client Two", customerEmail: cust2Email } }),
  ]);
  const statuses = [raceA.status, raceB.status].sort();
  assert.deepEqual(statuses, [201, 409], `Expected exactly one winner and one 409 conflict, got ${JSON.stringify(statuses)}`);
  const winner = raceA.status === 201 ? raceA : raceB;
  const winnerAuth = raceA.status === 201 ? c1 : c2;
  const loserAuth = raceA.status === 201 ? c2 : c1;
  seededBookingId = winner.payload.id;

  // 3. Ownership check (IDOR protection)
  await api(`/bookings/${seededBookingId}`, 404, { cookies: loserAuth.cookies });
  await api(`/bookings/${seededBookingId}/cancel`, 404, { method: "POST", cookies: loserAuth.cookies, csrf: loserAuth.cookies.memento_csrf });

  // 4. Honest Razorpay gating (503 without keys)
  await api(`/bookings/${seededBookingId}/payment-order`, 503, { method: "POST", cookies: winnerAuth.cookies, csrf: winnerAuth.cookies.memento_csrf });

  // 5. Blocked slot rejected
  await api("/admin/booking-availability", 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { slotDate: d2, startTime: "13:00", isBlocked: true, reason: "Studio maintenance" },
  });
  await api("/bookings", 409, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "blk_" + randomBytes(6).toString("hex") },
    body: { ...baseBody, slotDate: d2, startTime: "13:00" },
  });

  // 6. Expired hold automatically released
  const service = await db.photographyService.findUniqueOrThrow({ where: { slug: "weddings" }, include: { packages: true } });
  const resource = await db.bookingResource.findUniqueOrThrow({ where: { code: "main-studio" } });
  const expiredBkg = await db.booking.create({
    data: {
      bookingNumber: "BKG-EXPIRED-TEST", userId: null, serviceId: service.id, packageId: service.packages[0].id, resourceId: resource.id,
      slotDate: d3, startTime: "17:00", endTime: "20:00", eventLocation: "Test", customerName: "Ghost", customerEmail: "ghost@example.test", customerPhone: "9999999999",
      bookingStatus: "PENDING_HOLD", packageSnapshot: {}, addOnsSnapshot: [], referenceUploadIds: [],
      subtotalMinor: 0, advanceDueMinor: 0, totalMinor: 0, holdExpiresAt: new Date(Date.now() - 60_000), idempotencyKey: "exp_" + randomBytes(6).toString("hex"),
    },
  });
  await db.bookingAllocation.create({
    data: { bookingId: expiredBkg.id, resourceId: resource.id, slotDate: d3, startTime: "17:00", endTime: "20:00", status: "HELD", expiresAt: new Date(Date.now() - 60_000) },
  });
  const afterExpiry = await api(`/bookings/availability?serviceSlug=weddings&date=${d3}`, 200);
  assert.equal(afterExpiry.payload.slots.find((s) => s.startTime === "17:00").available, true);

  // 7. Admin approve, record payment, refund, offline booking, enquiries + RBAC + audit
  await api("/admin/bookings", 403, { cookies: c1.cookies });
  await api(`/admin/bookings/${seededBookingId}/approve`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { reason: "Slot verified by studio" },
  });
  await api(`/admin/bookings/${seededBookingId}/payments/record`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { kind: "PAYMENT", amountMinor: 360000, note: "Advance bank transfer received" },
  });
  await api(`/admin/bookings/${seededBookingId}/payments/record`, 422, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { kind: "REFUND", amountMinor: 900000, note: "Excess refund" },
  });

  const offline = await api("/admin/bookings/offline", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { serviceId: service.id, packageId: service.packages[0].id, slotDate: d3, startTime: "09:00", eventLocation: "Walk-in Studio", customerName: "Walk-in Client", customerEmail: "walkin@example.test", customerPhone: "9876543211", paidMinor: 200000, reason: "Walk-in booking" },
  });
  assert.equal(offline.payload.source, "OFFLINE");

  const enquiry = await api("/enquiries", 201, {
    method: "POST", body: { serviceSlug: "weddings", name: "Prospect", email: "prospect@example.test", message: "Looking for November coverage." },
  });
  await api(`/admin/enquiries/${enquiry.payload.id}`, 200, {
    method: "PATCH", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { status: "IN_REVIEW", staffNote: "Called prospect" },
  });

  const auditCount = await db.adminActivityLog.count({ where: { module: { in: ["booking-availability", "bookings", "booking-enquiries"] } } });
  assert.ok(auditCount >= 5);

  // Ensure c1 owns a visible booking for browser screenshots.
  if (winnerAuth !== c1) {
    const c1Bkg = await api("/bookings", 201, {
      method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
      extraHeaders: { "Idempotency-Key": "ui_" + randomBytes(6).toString("hex") },
      body: { ...baseBody, slotDate: d2, startTime: "09:00" },
    });
    seededBookingId = c1Bkg.payload.id;
  }

  console.info("Phase 06 backend concurrency, holds, expiry, RBAC, enquiries and audit passed.");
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
    "/photography/weddings/book",
    "/account/bookings",
    `/account/bookings/${seededBookingId}`,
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
        if (route !== `/account/bookings/${seededBookingId}`) {
          await page.screenshot({ path: `${output}/${route.replace(/[/?=&]/g, "_")}-${width}.png`, fullPage: true });
        }
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 06 responsive browser and axe matrix passed across all 8 viewports.");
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
