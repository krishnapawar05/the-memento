import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { AxeBuilder } from "@axe-core/playwright";
import { config } from "dotenv";
import { chromium } from "playwright-core";

config({ path: "apps/api/.env" });
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 03 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase03_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4313;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-03";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.verify@example.test";
const superPassword = "Strong" + randomBytes(8).toString("hex") + "9";
const adminEmail = "admin.verify@example.test";
const adminPassword = "Admin" + randomBytes(8).toString("hex") + "7";
const customerEmail = "customer.verify@example.test";
const customerPassword = "Cust" + randomBytes(8).toString("hex") + "5";
const customer2Email = "customer2.verify@example.test";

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
  return status;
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

async function api(path, expected, { method = "GET", body, cookies, csrf, originHeader = origin, extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (method !== "GET" && method !== "HEAD" && originHeader !== null) headers.origin = originHeader;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookies && Object.keys(cookies).length) headers.cookie = cookieHeader(cookies);
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const response = await fetch(`${origin}/api/v1${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : await response.json();
  assert.equal(response.status, expected, `${method} ${path}: expected ${expected}, got ${response.status} -> ${JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  // 1. Provisioning refuses missing env vars and succeeds with valid env vars.
  assert.notEqual(await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: "", SUPER_ADMIN_NAME: "", SUPER_ADMIN_PASSWORD: "",
  }), 0);
  assert.equal(await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Initial Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  }), 0);
  assert.notEqual(await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Duplicate", SUPER_ADMIN_PASSWORD: superPassword,
  }), 0);

  // 2. Public registration prevents privilege escalation & anti-enumeration.
  await api("/auth/register", 400, {
    method: "POST",
    body: { displayName: "Attacker", email: "evil@example.test", password: customerPassword, role: "SUPER_ADMIN" },
  });
  const reg1 = await api("/auth/register", 202, {
    method: "POST",
    body: { displayName: "Customer One", email: customerEmail, password: customerPassword },
  });
  const regDup = await api("/auth/register", 202, {
    method: "POST",
    body: { displayName: "Customer One", email: customerEmail, password: customerPassword },
  });
  assert.equal(reg1.payload.message, regDup.payload.message);

  // Verify email via single-use token (test harness reads token digest update cleanly via known token).
  const user1 = await db.user.findUniqueOrThrow({ where: { email: customerEmail }, include: { roles: { include: { role: true } } } });
  assert.deepEqual(user1.roles.map((r) => r.role.code), ["CUSTOMER"]);
  const verifyPlain = randomBytes(32).toString("base64url");
  await db.authToken.create({
    data: {
      userId: user1.id, purpose: "EMAIL_VERIFY",
      tokenDigest: createHash("sha256").update(verifyPlain).digest("hex"),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  await api("/auth/verify-email", 400, { method: "POST", body: { token: randomBytes(32).toString("base64url") } });
  await api("/auth/verify-email", 200, { method: "POST", body: { token: verifyPlain } });
  await api("/auth/verify-email", 400, { method: "POST", body: { token: verifyPlain } });

  // 3. Second customer for IDOR ownership checks.
  await api("/auth/register", 202, {
    method: "POST",
    body: { displayName: "Customer Two", email: customer2Email, password: customerPassword },
  });

  // 4. Login & portal isolation.
  await api("/auth/login", 401, { method: "POST", body: { email: customerEmail, password: "WrongPassword1" } });
  await api("/auth/login", 401, { method: "POST", body: { email: "nobody@example.test", password: "WrongPassword1" } });
  await api("/auth/admin/login", 401, { method: "POST", body: { email: customerEmail, password: customerPassword } });
  await api("/auth/super-admin/login", 401, { method: "POST", body: { email: customerEmail, password: customerPassword } });

  const custLogin = await api("/auth/login", 200, { method: "POST", body: { email: customerEmail, password: customerPassword } });
  assert.ok(custLogin.cookies.memento_session);
  assert.ok(custLogin.cookies.memento_csrf);
  const cust2Login = await api("/auth/login", 200, { method: "POST", body: { email: customer2Email, password: customerPassword } });

  // 5. Unauthenticated & CSRF checks on /me.
  await api("/me", 401);
  await api("/me", 403, { method: "PATCH", cookies: custLogin.cookies, body: { displayName: "No CSRF" } });
  await api("/me", 403, { method: "PATCH", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, originHeader: "https://evil.example", body: { displayName: "Bad Origin" } });
  const patched = await api("/me", 200, {
    method: "PATCH", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { displayName: "Customer One Updated", phone: "+91 9876543210", marketingOptIn: true },
  });
  assert.equal(patched.payload.displayName, "Customer One Updated");

  // 6. Address CRUD + default uniqueness + ownership (IDOR).
  const addr1 = await api("/me/addresses", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Customer One", phone: "+91 9876543210", line1: "12 Residency Road", city: "Bengaluru", state: "KA", postalCode: "560025", country: "IN", isDefault: true },
  });
  assert.equal(addr1.payload.isDefault, true);
  const addr2 = await api("/me/addresses", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { label: "Studio", recipientName: "Customer One", phone: "+91 9876543210", line1: "8 MG Road", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  assert.equal(addr2.payload.isDefault, true);
  const list1 = await api("/me/addresses", 200, { cookies: custLogin.cookies });
  assert.equal(list1.payload.items.filter((a) => a.isDefault).length, 1);

  await api(`/me/addresses/${addr1.payload.id}`, 404, {
    method: "PATCH", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf, body: { label: "Stolen" },
  });
  await api(`/me/addresses/${addr1.payload.id}`, 404, {
    method: "DELETE", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf,
  });

  // 7. RBAC: Customer denied admin/super-admin routes.
  await api("/admin/overview", 403, { cookies: custLogin.cookies });
  await api("/super-admin/activity", 403, { cookies: custLogin.cookies });
  await api("/super-admin/restricted-settings", 403, { cookies: custLogin.cookies });

  // 8. Super Admin creates Admin, verifies Admin isolation & append-only audit.
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  const createdAdmin = await api("/super-admin/admins", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { displayName: "Ops Admin", email: adminEmail, password: adminPassword, reason: "Phase 03 verification" },
  });
  const adminLogin = await api("/auth/admin/login", 200, { method: "POST", body: { email: adminEmail, password: adminPassword } });
  await api("/auth/super-admin/login", 401, { method: "POST", body: { email: adminEmail, password: adminPassword } });
  await api("/admin/overview", 200, { cookies: adminLogin.cookies });
  await api("/super-admin/activity", 403, { cookies: adminLogin.cookies });
  await api("/super-admin/security-events", 403, { cookies: adminLogin.cookies });
  await api("/super-admin/admins", 403, { cookies: adminLogin.cookies });
  await api("/super-admin/restricted-settings", 403, { cookies: adminLogin.cookies });

  // Audit logs are append-only via API and DB triggers, and omit secrets.
  await api("/super-admin/activity", 405, { method: "DELETE", cookies: superLogin.cookies });
  await api("/super-admin/security-events", 405, { method: "DELETE", cookies: superLogin.cookies });
  const actList = await api("/super-admin/activity", 200, { cookies: superLogin.cookies });
  assert.ok(actList.payload.items.length >= 1);
  assert.ok(!JSON.stringify(actList.payload).includes(adminPassword));
  assert.ok(!JSON.stringify(actList.payload).includes("passwordHash"));
  await assert.rejects(db.auditLog.deleteMany({}), /append-only/i);
  await assert.rejects(db.adminActivityLog.updateMany({ data: { reason: "tamper" } }), /append-only/i);

  // Deactivating Admin immediately revokes active sessions.
  await api(`/super-admin/admins/${createdAdmin.payload.id}`, 200, {
    method: "PATCH", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { active: false, reason: "Phase 03 deactivation check" },
  });
  await api("/admin/overview", 401, { cookies: adminLogin.cookies });

  // Super Admin cannot be deactivated via ordinary admin endpoint.
  const superUser = await db.user.findUniqueOrThrow({ where: { email: superEmail } });
  await api(`/super-admin/admins/${superUser.id}`, 403, {
    method: "PATCH", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { active: false, reason: "Should fail" },
  });

  // 9. Password reset revokes all active sessions & neutral anti-enumeration.
  const forgotKnown = await api("/auth/password/reset-request", 200, { method: "POST", body: { email: customerEmail } });
  const forgotUnknown = await api("/auth/password/reset-request", 200, { method: "POST", body: { email: "missing@example.test" } });
  assert.equal(forgotKnown.payload.message, forgotUnknown.payload.message);

  const resetPlain = randomBytes(32).toString("base64url");
  await db.authToken.create({
    data: {
      userId: user1.id, purpose: "PASSWORD_RESET",
      tokenDigest: createHash("sha256").update(resetPlain).digest("hex"),
      expiresAt: new Date(Date.now() + 1800_000),
    },
  });
  const nextPassword = "Reset" + randomBytes(8).toString("hex") + "3";
  await api("/auth/password/reset", 200, { method: "POST", body: { token: resetPlain, password: nextPassword } });
  await api("/auth/password/reset", 400, { method: "POST", body: { token: resetPlain, password: nextPassword } });
  await api("/me", 401, { cookies: custLogin.cookies });
  await api("/auth/login", 401, { method: "POST", body: { email: customerEmail, password: customerPassword } });
  const reLogin = await api("/auth/login", 200, { method: "POST", body: { email: customerEmail, password: nextPassword } });
  await api("/auth/logout", 200, { method: "POST", cookies: reLogin.cookies, csrf: reLogin.cookies.memento_csrf });
  await api("/me", 401, { cookies: reLogin.cookies });

  console.info("Phase 03 backend auth, CSRF, IDOR, RBAC, recovery and append-only audit passed.");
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
    "/login", "/register", "/forgot-password", "/reset-password", "/verify-email",
    "/admin/login", "/super-admin/login",
    "/account", "/account/profile", "/account/addresses", "/account/settings", "/account/orders",
    "/admin", "/super-admin",
  ];
  const results = [];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // Check public auth pages while signed out.
    for (const route of ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/admin/login", "/super-admin/login"]) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${route} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${route} at ${width}px`);
    }

    // Sign in as Super Admin via real UI to verify account + governance portals.
    await page.goto(origin + "/super-admin/login", { waitUntil: "networkidle" });
    await page.fill("#super-admin-login-email", superEmail);
    await page.fill("#super-admin-login-password", superPassword);
    await Promise.all([
      page.waitForURL("**/super-admin"),
      page.click('button[type="submit"]'),
    ]);
    await page.waitForSelector("table.audit-table");

    for (const route of ["/super-admin", "/admin", "/account", "/account/profile", "/account/addresses", "/account/settings", "/account/orders"]) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${route} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${route} at ${width}px`);
      if (width === 390 || width === 1440) {
        if (["/login", "/account", "/super-admin"].includes(route)) {
          await page.screenshot({ path: `${output}/${route.replace(/\//g, "_")}-${width}.png`, fullPage: true });
        }
      }
    }
    if (width === 390 || width === 1440) {
      await page.goto(origin + "/login", { waitUntil: "networkidle" });
      await page.screenshot({ path: `${output}/_login-${width}.png`, fullPage: true });
    }

    assert.deepEqual(errors, [], `Console/page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 03 responsive browser and axe matrix passed across all 8 viewports.");
}

try {
  await db.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  assert.equal(await runNode(["node_modules/prisma/build/index.js", "migrate", "deploy", "--schema", "apps/api/prisma/schema.prisma"]), 0);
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
