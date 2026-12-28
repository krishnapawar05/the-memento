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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 11 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase11_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4321;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-11";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p11@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const adminEmail = "admin.p11@example.test";
const adminPassword = "Admin" + randomBytes(8).toString("hex") + "7";
const custEmail = "cust.p11@example.test";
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

async function api(route, expected, { method = "GET", body, cookies, csrf } = {}) {
  const headers = {};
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
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 11 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  const superUser = await db.user.findUniqueOrThrow({ where: { email: superEmail } });

  const adminRole = await db.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Ops Manager", email: adminEmail, password: adminPassword } });
  const adminUser = await db.user.findUniqueOrThrow({ where: { email: adminEmail } });
  await db.userRole.create({ data: { userId: adminUser.id, roleId: adminRole.id } });
  const adminLogin = await api("/auth/admin/login", 200, { method: "POST", body: { email: adminEmail, password: adminPassword } });

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Priya Sen", email: custEmail, password: custPassword } });
  const custLogin = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });

  // 1. RBAC checks
  await api("/admin/dashboard/summary", 403, { cookies: custLogin.cookies });
  await api("/admin/customers", 403, { cookies: custLogin.cookies });
  await api("/admin/settings", 403, { cookies: custLogin.cookies });
  await api("/super-admin/activity", 403, { cookies: adminLogin.cookies });

  // Admin cannot deactivate Super Admin
  await api(`/admin/customers/${superUser.id}`, 403, {
    method: "PATCH", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { active: false, reason: "Unauthorized attempt" },
  });

  // Admin cannot modify taxRateBps / currency
  await api("/admin/settings", 403, {
    method: "PUT", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { taxRateBps: 1800, reason: "Unauthorized tax change" },
  });

  // Admin CAN modify operational settings & reflects publicly
  await api("/admin/settings", 200, {
    method: "PUT", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { brandName: "THE MEMENTO", announcement: "Festive framing slots now open.", isFixture: false, reason: "Update storefront announcement" },
  });
  const pubSettings = await api("/site-settings", 200);
  assert.equal(pubSettings.payload.announcement, "Festive framing slots now open.");

  // Super Admin CAN update taxRateBps
  await api("/admin/settings", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { taxRateBps: 1200, reason: "Confirm GST default" },
  });

  // 2. Content & Banner publishing workflow
  await api("/admin/content", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { key: "hero-intro", section: "homepage", heading: "Moments worth keeping.", status: "PUBLISHED", reason: "Publish homepage copy" },
  });
  await api("/admin/content", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { key: "draft-note", section: "homepage", heading: "Internal draft", status: "DRAFT", reason: "Keep hidden" },
  });
  const pubContent = await api("/site-content", 200);
  assert.ok(pubContent.payload.items.some((i) => i.key === "hero-intro"));
  assert.ok(!pubContent.payload.items.some((i) => i.key === "draft-note"));

  await api("/admin/banners", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { title: "Monsoon Promo", headline: "Handcrafted frames for your favourites.", placement: "offers", status: "PUBLISHED", reason: "Publish offers banner" },
  });
  const pubBanners = await api("/banners", 200);
  assert.equal(pubBanners.payload.items.length, 1);

  // 3. FAQ, Notifications & Dashboard real DB counts
  await api("/admin/faqs", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { category: "Shipping", question: "How are framed prints packaged?", answer: "Multi-layer protective corner guards and rigid boxing.", status: "PUBLISHED", reason: "Publish shipping FAQ" },
  });
  await api("/admin/notifications", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { audience: "ALL_STAFF", channel: "IN_APP", title: "Inventory check", message: "Review low-stock frames before Friday.", reason: "Create ops notice" },
  });

  const summary = await api("/admin/dashboard/summary", 200, { cookies: adminLogin.cookies });
  assert.equal(summary.payload.metrics.totalProducts, 55);
  assert.ok(summary.payload.metrics.totalCustomers >= 1);

  const analytics = await api("/admin/analytics/summary", 200, { cookies: adminLogin.cookies });
  assert.ok(Array.isArray(analytics.payload.ordersByStatus));

  const auditCount = await db.adminActivityLog.count({
    where: { module: { in: ["website-settings", "homepage-content", "banners", "faqs", "notifications"] } },
  });
  assert.ok(auditCount >= 7, `Expected >= 7 Phase 11 audit logs, got ${auditCount}`);

  console.info("Phase 11 backend RBAC, CMS publishing, settings gating, dashboard metrics, analytics & audit passed.");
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
    { path: "/admin", shot: "admin-overview" },
    { path: "/admin/products", shot: "admin-products" },
    { path: "/admin/offers", shot: "admin-offers" },
    { path: "/admin/customers", shot: "admin-customers" },
    { path: "/admin/analytics", shot: "admin-analytics" },
    { path: "/admin/settings", shot: "admin-settings" },
  ];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/admin/login", { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', adminEmail);
    await page.fill('input[type="password"]', adminPassword);
    await Promise.all([page.waitForURL("**/admin"), page.click('button[type="submit"]')]);

    for (const item of routes) {
      await page.goto(origin + item.path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${item.path} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${item.path} at ${width}px`);

      if ((width === 390 || width === 1440) && ["admin-overview", "admin-products", "admin-offers", "admin-settings"].includes(item.shot)) {
        await page.screenshot({ path: `${output}/${item.shot}-${width}.png`, fullPage: true });
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 11 responsive browser and axe matrix passed across all 8 viewports.");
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
