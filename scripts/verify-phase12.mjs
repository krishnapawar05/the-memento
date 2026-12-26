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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 12 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase12_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4322;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-12";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p12@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const adminEmail = "admin.p12@example.test";
const adminPassword = "Admin" + randomBytes(8).toString("hex") + "7";
const custEmail = "cust.p12@example.test";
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

async function api(route, expected, { method = "GET", body, cookies, csrf, rawText = false } = {}) {
  const headers = {};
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
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 12 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  const superUser = await db.user.findUniqueOrThrow({ where: { email: superEmail } });

  // 1. Provision regular Admin via Super Admin API
  const createdAdmin = await api("/super-admin/admins", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { displayName: "Ops Staff", email: adminEmail, password: adminPassword, reason: "Onboard ops admin" },
  });
  const adminLogin = await api("/auth/admin/login", 200, { method: "POST", body: { email: adminEmail, password: adminPassword } });

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Regular Customer", email: custEmail, password: custPassword } });
  const custLogin = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });

  // 2. Permission bypass attempts blocked
  for (const path of ["/super-admin/activity/search", "/super-admin/activity/export", "/super-admin/suspicious-activity", "/super-admin/admins", "/super-admin/roles", "/super-admin/system-config"]) {
    await api(path, 403, { cookies: custLogin.cookies });
    await api(path, 403, { cookies: adminLogin.cookies });
  }

  // 3. Audit-log tampering blocked (405 Method Not Allowed)
  await api("/super-admin/activity", 405, { method: "DELETE", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf });
  await api("/super-admin/activity", 405, { method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf, body: {} });
  await api("/super-admin/security-events", 405, { method: "DELETE", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf });

  // 4. Privilege escalation & Super Admin protection
  await api("/super-admin/roles/ADMIN/permissions", 403, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { permissions: ["catalog.manage", "settings.restricted"], reason: "Escalation attempt" },
  });
  await api(`/super-admin/admins/${superUser.id}`, 403, {
    method: "PATCH", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { active: false, reason: "Cannot deactivate super admin" },
  });

  // 5. Granular role permissions update (safe subset) & restore
  const roles = await api("/super-admin/roles", 200, { cookies: superLogin.cookies });
  assert.ok(roles.payload.superAdminOnlyPermissions.includes("settings.restricted"));
  await api("/super-admin/roles/ADMIN/permissions", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { permissions: roles.payload.adminAssignablePermissions, reason: "Confirm standard admin matrix" },
  });

  // 6. Banner change + controlled reversal (new audit entry; original preserved!)
  const banner = await api("/admin/banners", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { title: "Reversible Banner", headline: "Original headline", placement: "offers", status: "PUBLISHED", reason: "Initial publish" },
  });
  await api(`/admin/banners/${banner.payload.id}`, 200, {
    method: "PATCH", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { status: "ARCHIVED", headline: "Changed headline", reason: "Temporary archive" },
  });
  const patchLog = await db.adminActivityLog.findFirstOrThrow({
    where: { module: "banners", entityId: banner.payload.id, action: "update_banner" },
    orderBy: { createdAt: "desc" },
  });
  const rev = await api(`/super-admin/activity/${patchLog.id}/reverse`, 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { confirm: true, reason: "Restore archived banner" },
  });
  assert.equal(rev.payload.reversed, true);
  const restored = await db.siteBanner.findUniqueOrThrow({ where: { id: banner.payload.id } });
  assert.equal(restored.status, "PUBLISHED");
  assert.equal(restored.headline, "Original headline");
  // Original audit row must still exist unchanged!
  const origStillExists = await db.adminActivityLog.findUnique({ where: { id: patchLog.id } });
  assert.ok(origStillExists);

  // Irreversible financial module reversal must be rejected (422)
  const fakeFinancialLog = await db.adminActivityLog.create({
    data: {
      actorId: superUser.id, actorName: "Test", sessionId: randomBytes(16).toString("hex").replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"),
      action: "manual_coin_debit", module: "rewards-wallets", entityId: superUser.id, previousValue: { balance: 100 }, newValue: { balance: 50 }, reason: "Fin test", requestId: randomBytes(16).toString("hex").replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"),
    },
  });
  await api(`/super-admin/activity/${fakeFinancialLog.id}/reverse`, 422, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { confirm: true, reason: "Attempt financial rollback" },
  });

  // 7. CSV Export & suspicious activity
  const csvRes = await api("/super-admin/activity/export?module=banners", 200, { cookies: superLogin.cookies, rawText: true });
  assert.ok(csvRes.response.headers.get("content-type")?.includes("text/csv"));
  assert.ok(csvRes.payload.includes("Reversible") || csvRes.payload.includes("reverse_change"));

  const susp = await api("/super-admin/suspicious-activity", 200, { cookies: superLogin.cookies });
  assert.ok(Array.isArray(susp.payload.sensitiveActions));

  // 8. Session revocation immediately invalidates Admin session
  const revoked = await api(`/super-admin/admins/${createdAdmin.payload.id}/revoke-sessions`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { reason: "Verify immediate revocation" },
  });
  assert.ok(revoked.payload.revokedCount >= 1);
  await api("/admin/dashboard/summary", 401, { cookies: adminLogin.cookies });

  // 9. System config snapshot
  const sysCfg = await api("/super-admin/system-config", 200, { cookies: superLogin.cookies });
  assert.ok(sysCfg.payload.rewardConfig && sysCfg.payload.integrations);

  console.info("Phase 12 backend bypass protection, 405 audit lock, privilege escalation block, session revocation, controlled reversal, CSV export & suspicious activity passed.");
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
    { path: "/super-admin", shot: "sa-activity" },
    { path: "/super-admin/suspicious", shot: "sa-suspicious" },
    { path: "/super-admin/admins", shot: "sa-admins" },
    { path: "/super-admin/roles", shot: "sa-roles" },
    { path: "/super-admin/security", shot: "sa-security" },
    { path: "/super-admin/config", shot: "sa-config" },
  ];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/super-admin/login", { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', superEmail);
    await page.fill('input[type="password"]', superPassword);
    await Promise.all([page.waitForURL("**/super-admin"), page.click('button[type="submit"]')]);

    for (const item of routes) {
      await page.goto(origin + item.path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${item.path} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${item.path} at ${width}px`);

      if ((width === 390 || width === 1440) && ["sa-activity", "sa-admins", "sa-roles", "sa-config"].includes(item.shot)) {
        await page.screenshot({ path: `${output}/${item.shot}-${width}.png`, fullPage: true });
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 12 responsive browser and axe matrix passed across all 8 viewports.");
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
