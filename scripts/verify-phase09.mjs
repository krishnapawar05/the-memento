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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 09 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase09_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4319;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-09";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p9@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const adminEmail = "admin.p9@example.test";
const adminPassword = "Admin" + randomBytes(8).toString("hex") + "7";
const custEmail = "cust.p9@example.test";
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
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 09 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  // Create a normal Admin via direct DB for testing restricted settings RBAC.
  const adminRole = await db.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Ops Admin", email: adminEmail, password: adminPassword } });
  const adminUser = await db.user.findUniqueOrThrow({ where: { email: adminEmail } });
  await db.userRole.create({ data: { userId: adminUser.id, roleId: adminRole.id } });
  const adminLogin = await api("/auth/admin/login", 200, { method: "POST", body: { email: adminEmail, password: adminPassword } });

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Kavya Mehta", email: custEmail, password: custPassword } });
  const custLogin = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const custUser = await db.user.findUniqueOrThrow({ where: { email: custEmail } });

  // 1. Overview & RBAC
  const overview = await api("/rewards/overview", 200);
  assert.equal(overview.payload.games.length, 5);
  assert.equal(overview.payload.config.isFixtureDefault, true);

  await api("/admin/rewards/config", 403, { cookies: custLogin.cookies });
  await api("/admin/rewards/config", 403, {
    method: "PUT", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { coinValueMinor: 50, reason: "Unauthorized admin rate change" },
  });
  await api("/admin/rewards/config", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { coinValueMinor: 100, minRedeemCoins: 10, maxCoinsPerOrder: 500, dailyGameLimit: 10, reason: "Verify config update" },
  });

  // 2. Manual credit/debit, idempotency, negative guard & expiry
  const adjKey = "p9_credit_" + randomBytes(6).toString("hex");
  await api(`/admin/rewards/wallets/${custUser.id}/adjust`, 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 120, reason: "Welcome bonus", idempotencyKey: adjKey },
  });
  const replay = await api(`/admin/rewards/wallets/${custUser.id}/adjust`, 200, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 120, reason: "Welcome bonus", idempotencyKey: adjKey },
  });
  assert.equal(replay.payload.wallet.balance, 120);

  await api(`/admin/rewards/wallets/${custUser.id}/adjust`, 409, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "DEBIT", amount: 500, reason: "Exceeds balance", idempotencyKey: "p9_over_" + randomBytes(4).toString("hex") },
  });

  // Insert an already-expired credit row and verify /me/coins expires it idempotently
  const walletRow = await db.coinWallet.findUniqueOrThrow({ where: { userId: custUser.id } });
  await db.coinWallet.update({ where: { id: walletRow.id }, data: { balance: { increment: 30 }, totalEarned: { increment: 30 } } });
  await db.coinTransaction.create({
    data: {
      walletId: walletRow.id, userId: custUser.id, type: "EARN_CAMPAIGN", direction: "CREDIT",
      amount: 30, balanceAfter: 150, source: "Old campaign", idempotencyKey: "p9_old_" + randomBytes(4).toString("hex"),
      expiresAt: new Date(Date.now() - 86_400_000), expiredProcessed: false,
    },
  });
  const walletAfterExpire = await api("/me/coins", 200, { cookies: custLogin.cookies });
  assert.equal(walletAfterExpire.payload.wallet.balance, 120);
  assert.equal(walletAfterExpire.payload.wallet.totalExpired, 30);

  // 3. Watch & Earn verification (no instant award; real elapsed time required)
  const vid = await api("/admin/rewards/videos", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { slug: "studio-film-p9", title: "Behind the Linen Album", description: "Short preview of studio binding craft.", videoUrl: "/videos/sample.mp4", durationSeconds: 5, minWatchRatioBps: 9000, rewardCoins: 20, dailyCapPerUser: 1, active: true, fixture: true, reason: "Seed verification campaign" },
  });
  const startedVid = await api(`/rewards/videos/${vid.payload.id}/start`, 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  // Immediate claim MUST fail
  await api(`/rewards/videos/sessions/${startedVid.payload.sessionId}/claim`, 422, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  // Advance start timestamp in DB by 6s to simulate completed wall-clock viewing without slow test waits
  await db.videoWatchSession.update({ where: { id: startedVid.payload.sessionId }, data: { startedAt: new Date(Date.now() - 6000) } });
  await api(`/rewards/videos/sessions/${startedVid.payload.sessionId}/progress`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { deltaSeconds: 5 } });
  const claimVid = await api(`/rewards/videos/sessions/${startedVid.payload.sessionId}/claim`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  assert.equal(claimVid.payload.coinsAwarded, 20);
  // Duplicate claim & same-day restart blocked
  await api(`/rewards/videos/sessions/${startedVid.payload.sessionId}/claim`, 409, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  await api(`/rewards/videos/${vid.payload.id}/start`, 409, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });

  // 4. All 5 Play & Earn games + tamper check + duplicate guard
  const spin = await api("/rewards/games/SPIN_WHEEL/start", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  // Tampered payload carrying rewardCoins MUST be rejected by strict Zod schema
  await api(`/rewards/games/sessions/${spin.payload.sessionId}/complete`, 400, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { rewardCoins: 99999 } });
  await api(`/rewards/games/sessions/${spin.payload.sessionId}/complete`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: {} });
  await api(`/rewards/games/sessions/${spin.payload.sessionId}/complete`, 409, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: {} });
  await api("/rewards/games/SPIN_WHEEL/start", 409, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });

  const scratch = await api("/rewards/games/SCRATCH_CARD/start", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  await api(`/rewards/games/sessions/${scratch.payload.sessionId}/complete`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: {} });

  const checkin = await api("/rewards/games/DAILY_CHECKIN/start", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  await api(`/rewards/games/sessions/${checkin.payload.sessionId}/complete`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: {} });

  const mem = await api("/rewards/games/MEMORY_MATCH/start", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  await api(`/rewards/games/sessions/${mem.payload.sessionId}/complete`, 422, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { matchedPairs: 2, moves: 4 } });
  await api(`/rewards/games/sessions/${mem.payload.sessionId}/complete`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { matchedPairs: 4, moves: 6 } });

  const quiz = await api("/rewards/games/QUIZ_CHALLENGE/start", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  const quizRes = await api(`/rewards/games/sessions/${quiz.payload.sessionId}/complete`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { answers: [1, 1, 1] } });
  assert.equal(quizRes.payload.score, 100);
  assert.equal(quizRes.payload.rewardCoins, 35);

  // 5. Concurrent wallet debit test (balance cannot go negative)
  const balNow = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  const halfPlus = Math.floor(balNow / 2) + 10;
  const [r1, r2] = await Promise.all([
    fetch(`${origin}/api/v1/admin/rewards/wallets/${custUser.id}/adjust`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie: cookieHeader(adminLogin.cookies), "X-CSRF-Token": adminLogin.cookies.memento_csrf },
      body: JSON.stringify({ direction: "DEBIT", amount: halfPlus, reason: "Race debit 1", idempotencyKey: "race_d1_" + randomBytes(4).toString("hex") }),
    }),
    fetch(`${origin}/api/v1/admin/rewards/wallets/${custUser.id}/adjust`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie: cookieHeader(adminLogin.cookies), "X-CSRF-Token": adminLogin.cookies.memento_csrf },
      body: JSON.stringify({ direction: "DEBIT", amount: halfPlus, reason: "Race debit 2", idempotencyKey: "race_d2_" + randomBytes(4).toString("hex") }),
    }),
  ]);
  const statuses = [r1.status, r2.status];
  assert.ok(statuses.filter((s) => s === 201).length === 1, `Expected exactly 1 concurrent debit win, got ${statuses}`);
  const afterRace = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  assert.ok(afterRace >= 0, "Wallet balance must never be negative");

  // Restore balance for checkout redemption & reversal test
  await api(`/admin/rewards/wallets/${custUser.id}/adjust`, 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 100, reason: "Top up for checkout test", idempotencyKey: "p9_topup_" + randomBytes(4).toString("hex") },
  });

  // 6. Checkout coin redemption & cancellation reversal
  const frameVar = await db.productVariant.findUniqueOrThrow({ where: { sku: "MEM-FRM-8X10-WAL" } });
  const cart = await api("/cart/items", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { variantId: frameVar.id, quantity: 1 } });
  const addr = await api("/me/addresses", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { label: "Home", recipientName: "Kavya Mehta", phone: "+91 9888877777", line1: "14 Gallery Lane", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  const quote = await api("/cart/quote", 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { deliveryOptionId: "standard", coinsToRedeem: 50 } });
  assert.equal(quote.payload.coinsApplied, 50);
  assert.equal(quote.payload.coinDiscountMinor, 5000);

  const balBeforeOrder = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  const order = await api("/checkout", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    extraHeaders: { "Idempotency-Key": "p9_chk_" + randomBytes(6).toString("hex") },
    body: { cartVersion: cart.payload.version, addressId: addr.payload.id, deliveryOptionId: "standard", coinsToRedeem: 50, paymentMethod: "COD", policyAccepted: true },
  });
  const balAfterOrder = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  assert.equal(balAfterOrder, balBeforeOrder - 50);

  await api(`/orders/${order.payload.orderId}/cancel`, 200, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  const balAfterCancel = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  assert.equal(balAfterCancel, balBeforeOrder);

  // 7. Approved feedback awards coins once
  const fb = await api("/feedback", 201, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { kind: "TESTIMONIAL", rating: 5, subject: "Reward test", message: "Wonderful craftsmanship across our custom frame." },
  });
  await api(`/admin/feedback/${fb.payload.id}/moderate`, 200, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { status: "APPROVED", staffResponse: "Thank you!" },
  });
  const balAfterFb = (await api("/me/coins", 200, { cookies: custLogin.cookies })).payload.wallet.balance;
  assert.equal(balAfterFb, balBeforeOrder + 25);

  // Keep 1 item in cart for browser /checkout screenshot verification
  await api("/cart/items", 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf, body: { variantId: frameVar.id, quantity: 1 } });

  const auditCount = await db.adminActivityLog.count({
    where: { module: { in: ["rewards-config", "rewards-videos", "rewards-wallets"] } },
  });
  assert.ok(auditCount >= 5, `Expected >= 5 rewards audit rows, got ${auditCount}`);

  // 8. Section 7 extended checks: status, filtered pagination, playbackToken, expired session, disabled-game, report, CSV, FEFO expiry
  const statusRes = await api("/me/rewards/status", 200, { cookies: custLogin.cookies });
  assert.equal(statusRes.payload.videosUsedToday, 1);
  assert.equal(statusRes.payload.gamesUsedToday, 5);
  assert.equal(statusRes.payload.checkin.checkedInToday, true);
  assert.ok(statusRes.payload.checkin.streak >= 1);

  const filteredCoins = await api("/me/coins?type=EARN_VIDEO&direction=CREDIT&page=1&limit=5", 200, { cookies: custLogin.cookies });
  assert.ok(filteredCoins.payload.pagination.total >= 1);
  assert.ok(filteredCoins.payload.transactions.every((t) => t.type === "EARN_VIDEO" && t.direction === "CREDIT"));

  // Invalid playbackToken must fail
  const vid2 = await api("/admin/rewards/videos", 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { slug: "studio-film-p9-tok", title: "Token Check Film", description: "Verifies playback token binding.", videoUrl: "/videos/sample.mp4", durationSeconds: 5, minWatchRatioBps: 9000, rewardCoins: 10, dailyCapPerUser: 1, active: true, fixture: true, reason: "Test playback token check" },
  });
  const startedVid2 = await api(`/rewards/videos/${vid2.payload.id}/start`, 201, { method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf });
  await api(`/rewards/videos/sessions/${startedVid2.payload.sessionId}/progress`, 403, {
    method: "POST", cookies: custLogin.cookies, csrf: custLogin.cookies.memento_csrf,
    body: { deltaSeconds: 2, playbackToken: "wrong_token_123456" },
  });
  // Pause campaign via PATCH
  const pausedVid2 = await api(`/admin/rewards/videos/${vid2.payload.id}`, 200, {
    method: "PATCH", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { active: false, reason: "Pause test campaign" },
  });
  assert.equal(pausedVid2.payload.active, false);

  // Admin wallet list, report JSON & CSV export (blocked for customers)
  await api("/admin/rewards/report", 403, { cookies: custLogin.cookies });
  const walletList = await api("/admin/rewards/wallets?page=1&limit=10", 200, { cookies: adminLogin.cookies });
  assert.ok(walletList.payload.items.length >= 1);
  const report = await api("/admin/rewards/report?page=1&limit=10", 200, { cookies: adminLogin.cookies });
  assert.ok(report.payload.summary.outstandingCoins >= 0);
  assert.ok(report.payload.breakdown.length >= 1);
  const csvResp = await fetch(`${origin}/api/v1/admin/rewards/report?format=csv`, {
    headers: { cookie: cookieHeader(adminLogin.cookies) },
  });
  assert.equal(csvResp.status, 200);
  const csvText = await csvResp.text();
  assert.ok(csvText.includes("Timestamp") && csvText.includes("EARN_VIDEO"), "CSV export should include header and rows");

  // Expired game session & disabled game mid-flight checks on a fresh customer
  const cust2Email = "cust2.p9@example.test";
  const cust2Password = "Cust2" + randomBytes(8).toString("hex") + "7";
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Aarav Test", email: cust2Email, password: cust2Password } });
  const cust2Login = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: cust2Password } });
  const cust2User = await db.user.findUniqueOrThrow({ where: { email: cust2Email } });

  const expSpin = await api("/rewards/games/SPIN_WHEEL/start", 201, { method: "POST", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf });
  await db.gameSession.update({ where: { id: expSpin.payload.sessionId }, data: { startedAt: new Date(Date.now() - 35 * 60 * 1000) } });
  await api(`/rewards/games/sessions/${expSpin.payload.sessionId}/complete`, 410, { method: "POST", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf, body: {} });

  // FEFO expiry check: earn 40 (old, spent) + earn 60 (future) -> spend 40 -> old credit expires -> balance stays 60!
  await api(`/admin/rewards/wallets/${cust2User.id}/adjust`, 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 40, reason: "Older credit", idempotencyKey: "fefo_old_" + randomBytes(4).toString("hex") },
  });
  await api(`/admin/rewards/wallets/${cust2User.id}/adjust`, 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "CREDIT", amount: 60, reason: "Newer credit", idempotencyKey: "fefo_new_" + randomBytes(4).toString("hex") },
  });
  await api(`/admin/rewards/wallets/${cust2User.id}/adjust`, 201, {
    method: "POST", cookies: adminLogin.cookies, csrf: adminLogin.cookies.memento_csrf,
    body: { direction: "DEBIT", amount: 40, reason: "Spend oldest first", idempotencyKey: "fefo_deb_" + randomBytes(4).toString("hex") },
  });
  const oldTx = await db.coinTransaction.findFirstOrThrow({ where: { userId: cust2User.id, reason: "Older credit" } });
  await db.coinTransaction.update({ where: { id: oldTx.id }, data: { expiresAt: new Date(Date.now() - 86_400_000) } });
  const fefoWallet = await api("/me/coins", 200, { cookies: cust2Login.cookies });
  assert.equal(fefoWallet.payload.wallet.balance, 60, "FEFO expiry must not deduct newer coins when older credit was already spent");
  assert.equal(fefoWallet.payload.wallet.totalExpired, 0);

  // Disabled game rejected mid-flight
  const scratch2 = await api("/rewards/games/SCRATCH_CARD/start", 201, { method: "POST", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf });
  await api("/admin/rewards/config", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { activeGames: ["SPIN_WHEEL", "DAILY_CHECKIN", "MEMORY_MATCH", "QUIZ_CHALLENGE"], reason: "Disable scratch card mid-flight" },
  });
  await api(`/rewards/games/sessions/${scratch2.payload.sessionId}/complete`, 403, { method: "POST", cookies: cust2Login.cookies, csrf: cust2Login.cookies.memento_csrf, body: {} });
  // Re-enable all games before browser checks
  await api("/admin/rewards/config", 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { activeGames: ["SPIN_WHEEL", "SCRATCH_CARD", "DAILY_CHECKIN", "MEMORY_MATCH", "QUIZ_CHALLENGE"], reason: "Re-enable games for browser checks" },
  });

  // Customer wallet isolation check
  await api(`/admin/rewards/wallets/${custUser.id}`, 403, { cookies: cust2Login.cookies });

  console.info("Phase 09 backend ledger, FEFO expiry, RBAC, Watch & Earn, 5 games, race debit, checkout redemption/reversal, report CSV, review reward & audit passed.");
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
    { path: "/rewards", shot: "rewards" },
    { path: "/account/coins", shot: "my-coins" },
    { path: "/rewards/watch", shot: "watch-earn" },
    { path: "/rewards/games", shot: "games" },
    { path: "/checkout", shot: "checkout-coins" },
  ];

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

    for (const item of routes) {
      await page.goto(origin + item.path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${item.path} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${item.path} at ${width}px`);

      if (width === 390 || width === 1440) {
        await page.screenshot({ path: `${output}/${item.shot}-${width}.png`, fullPage: true });
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 09 responsive browser and axe matrix passed across all 8 viewports.");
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
