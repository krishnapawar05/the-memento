import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 08 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase08_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4318;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-08";
const uploadDir = path.resolve(output, "private-uploads");
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p8@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const cust1Email = "cust1.p8@example.test";
const cust2Email = "cust2.p8@example.test";
const custPassword = "Cust" + randomBytes(8).toString("hex") + "5";

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin,
  MEMENTO_APP_ORIGIN: origin,
  MEMENTO_PRIVATE_UPLOAD_DIR: uploadDir,
  PORT: String(port),
  HOST: "127.0.0.1",
};

const db = new PrismaClient({ datasourceUrl: url.toString() });
let server;
let browser;
let seededAlbumId = "";
let seededShareToken = "";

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
  const ct = response.headers.get("content-type") ?? "";
  const payload = response.status === 204 ? null : ct.includes("json") ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${payload instanceof ArrayBuffer ? "[bin]" : JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 08 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed.ts"]);
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  await api("/auth/register", 202, { method: "POST", body: { displayName: "Ananya Kapoor", email: cust1Email, password: custPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Rohan Verma", email: cust2Email, password: custPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: cust1Email, password: custPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: custPassword } });
  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });

  const user1 = await db.user.findUniqueOrThrow({ where: { email: cust1Email } });
  const user2 = await db.user.findUniqueOrThrow({ where: { email: cust2Email } });
  const sampleAsset = await db.mediaAsset.findFirstOrThrow({ where: { stem: "wedding" } });
  const sampleService = await db.photographyService.findFirstOrThrow({ where: { status: "PUBLISHED" } });
  const sampleProduct = await db.product.findFirstOrThrow({ where: { status: "PUBLISHED" } });

  // Seed two private albums owned by user1: one view-only, one downloadable
  const albumViewOnly = await db.galleryAlbum.create({
    data: {
      slug: "private-view-" + randomBytes(4).toString("hex"),
      title: "Family Courtyard Preview",
      description: "Private view-only collection for verification.",
      visibility: "PRIVATE",
      ownerId: user1.id,
      allowDownloads: false,
      serviceId: sampleService.id,
      images: { create: [{ caption: "Courtyard morning", assetId: sampleAsset.id, position: 0 }] },
    },
    include: { images: true },
  });
  const albumDownload = await db.galleryAlbum.create({
    data: {
      slug: "private-dl-" + randomBytes(4).toString("hex"),
      title: "Wedding Heirloom Selection",
      description: "Private downloadable collection for verification.",
      visibility: "PRIVATE",
      ownerId: user1.id,
      allowDownloads: true,
      serviceId: sampleService.id,
      images: { create: [{ caption: "Ceremony portrait", assetId: sampleAsset.id, position: 0 }] },
    },
    include: { images: true },
  });
  seededAlbumId = albumDownload.id;

  // Seed FAQs (1 published, 1 draft)
  await db.faqItem.createMany({
    data: [
      { category: "Galleries", question: "How long do private share links stay active?", answer: "Share links expire after the duration chosen by the album owner and can be revoked at any time.", status: "PUBLISHED", position: 1 },
      { category: "Internal", question: "Draft FAQ hidden?", answer: "Must not be returned publicly.", status: "DRAFT", position: 2 },
    ],
  });

  // 1. Private gallery isolation between customers
  const c1Index = await api("/me/galleries", 200, { cookies: c1.cookies });
  assert.equal(c1Index.payload.albums.length, 2);
  const c2Index = await api("/me/galleries", 200, { cookies: c2.cookies });
  assert.equal(c2Index.payload.albums.length, 0);

  await api(`/me/galleries/${albumDownload.id}`, 404, { cookies: c2.cookies });
  await api(`/me/gallery-favourites/${albumDownload.images[0].id}`, 404, { method: "PUT", cookies: c2.cookies, csrf: c2.cookies.memento_csrf });
  await api(`/me/galleries/${albumDownload.id}/images/${albumDownload.images[0].id}/download`, 404, { cookies: c2.cookies });
  await api(`/me/galleries/${albumDownload.id}/shares`, 404, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { expiresInHours: 24 } });

  // 2. Owner favourite & download permission checks
  await api(`/me/gallery-favourites/${albumDownload.images[0].id}`, 200, { method: "PUT", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });
  await api(`/me/galleries/${albumViewOnly.id}/images/${albumViewOnly.images[0].id}/download`, 403, { cookies: c1.cookies });
  const dlRes = await api(`/me/galleries/${albumDownload.id}/images/${albumDownload.images[0].id}/download`, 200, { cookies: c1.cookies });
  assert.equal(dlRes.response.headers.get("cache-control"), "private, no-store");
  assert.equal(dlRes.response.headers.get("x-content-type-options"), "nosniff");
  assert.ok(dlRes.response.headers.get("content-type")?.includes("image/webp"));

  // 3. Share link creation, redemption, revocation & expiry
  const share1 = await api(`/me/galleries/${albumDownload.id}/shares`, 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { expiresInHours: 48, allowDownloads: false },
  });
  seededShareToken = share1.payload.token;
  const redeemed = await api(`/gallery-shares/${share1.payload.token}`, 200);
  assert.equal(redeemed.payload.albumTitle, albumDownload.title);

  const shareRevoke = await api(`/me/galleries/${albumDownload.id}/shares`, 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { expiresInHours: 24 },
  });
  await api(`/me/galleries/${albumDownload.id}/shares/${shareRevoke.payload.id}`, 204, { method: "DELETE", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });
  await api(`/gallery-shares/${shareRevoke.payload.token}`, 404);

  const expiredPlain = randomBytes(32).toString("base64url");
  await db.galleryShareLink.create({
    data: {
      albumId: albumDownload.id,
      tokenDigest: createHash("sha256").update(expiredPlain).digest("hex"),
      expiresAt: new Date(Date.now() - 3600_000),
      createdById: user1.id,
    },
  });
  await api(`/gallery-shares/${expiredPlain}`, 404);

  // 4. Admin grant & revoke + audit log
  await api(`/admin/galleries/${albumViewOnly.id}/grants`, 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { userId: user2.id, canDownload: false, reason: "Family member invited" },
  });
  await api(`/me/galleries/${albumViewOnly.id}`, 200, { cookies: c2.cookies });
  await api(`/admin/galleries/${albumViewOnly.id}/grants/${user2.id}`, 204, {
    method: "DELETE", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    extraHeaders: { "X-Change-Reason": "Revoking after review" },
  });
  await api(`/me/galleries/${albumViewOnly.id}`, 404, { cookies: c2.cookies });

  // 5. Feedback upload, testimonial & review moderation
  const imgBuf = await sharp({ create: { width: 600, height: 450, channels: 3, background: { r: 210, g: 198, b: 185 } } }).jpeg().toBuffer();
  const upload = await api("/uploads", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { filename: "review-photo.jpg", dataBase64: imgBuf.toString("base64"), purpose: "review_attachment" },
  });
  const fb = await api("/feedback", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { kind: "TESTIMONIAL", rating: 5, subject: "Heirloom framing", message: "The warm ivory framing felt truly timeless and carefully finished.", attachmentUploadId: upload.payload.id },
  });
  const beforeApprove = await api("/testimonials", 200);
  assert.ok(!beforeApprove.payload.items.some((i) => i.quote.includes("warm ivory framing")));

  await api(`/admin/feedback/${fb.payload.id}/moderate`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { status: "APPROVED", staffResponse: "Thank you for trusting THE MEMENTO." },
  });
  const afterApprove = await api("/testimonials", 200);
  assert.ok(afterApprove.payload.items.some((i) => i.quote.includes("warm ivory framing")));

  const prodRev = await api(`/reviews/product/${sampleProduct.id}`, 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { rating: 5, title: "Museum-grade wood", quote: "Lovely walnut finish that suited our living room wall." },
  });
  await api(`/admin/reviews/product/${prodRev.payload.id}/moderate`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { decision: "APPROVE", staffResponse: "Delighted you loved it." },
  });
  const prodDetail = await api(`/products/${sampleProduct.slug}`, 200);
  assert.ok(prodDetail.payload.reviews.some((r) => r.title === "Museum-grade wood"));

  const svcRev = await api(`/reviews/service/${sampleService.slug}`, 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { rating: 5, quote: "Calm direction throughout our morning session." },
  });
  await api(`/admin/reviews/service/${svcRev.payload.id}/moderate`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { decision: "HIDE", staffResponse: "Hidden after verification test" },
  });
  const svcDetail = await api(`/services/${sampleService.slug}`, 200);
  assert.ok(!svcDetail.payload.reviews.some((r) => r.quote.includes("Calm direction")));

  // 6. FAQs, contact enquiry & support ticket ownership
  const faqs = await api("/faqs", 200);
  assert.equal(faqs.payload.items.length, 1);

  await api("/contact-enquiries", 201, {
    method: "POST",
    body: { name: "Visitor", email: "visitor.p8@example.test", topic: "General enquiry", message: "Can you advise on frame sizing for our hallway?" },
  });
  const adminEnq = await api("/admin/contact-enquiries", 200, { cookies: superLogin.cookies });
  assert.ok(adminEnq.payload.items.length >= 1);

  // Create order for user2 and confirm user1 cannot attach it to their ticket
  const otherAddr = await db.customerAddress.create({
    data: { userId: user2.id, label: "Home", recipientName: "Rohan", phone: "+91 9000000000", line1: "1 Street", city: "Mumbai", state: "MH", postalCode: "400001", country: "IN" },
  });
  const otherOrder = await db.order.create({
    data: {
      orderNumber: "ORD-P8-" + randomBytes(3).toString("hex").toUpperCase(),
      userId: user2.id,
      idempotencyKey: "p8_other_" + randomBytes(6).toString("hex"),
      addressSnapshot: { line1: otherAddr.line1 },
      deliveryOption: "standard",
      subtotalMinor: 100000,
      discountMinor: 0,
      shippingMinor: 0,
      taxMinor: 0,
      totalMinor: 100000,
      currency: "INR",
      paymentMethod: "COD",
      orderStatus: "PENDING_CONFIRMATION",
      paymentStatus: "PENDING",
      policyAcceptedAt: new Date(),
    },
  });
  await api("/support-tickets", 404, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { category: "ORDER_COMPLAINT", orderId: otherOrder.id, subject: "Wrong order ref", message: "Testing cross-account protection." },
  });

  const ticket = await api("/support-tickets", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { category: "GENERAL", subject: "Framing guidance", message: "Could you recommend ivory vs natural oak?" },
  });
  await api(`/support-tickets/${ticket.payload.id}`, 404, { cookies: c2.cookies });
  await api(`/support-tickets/${ticket.payload.id}/messages`, 404, { method: "POST", cookies: c2.cookies, csrf: c2.cookies.memento_csrf, body: { body: "Intrusion attempt" } });
  await api(`/support-tickets/${ticket.payload.id}/messages`, 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { body: "Happy to share wall dimensions." } });
  await api(`/admin/support-tickets/${ticket.payload.id}/reply`, 200, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    body: { body: "Natural oak pairs wonderfully with warm plaster.", status: "RESOLVED" },
  });

  const auditCount = await db.adminActivityLog.count({
    where: { module: { in: ["gallery-grants", "feedback", "reviews", "support-tickets"] } },
  });
  assert.ok(auditCount >= 6, `Expected >= 6 Phase 08 audit rows, got ${auditCount}`);

  console.info("Phase 08 backend gallery isolation, downloads, expiring/revoked shares, moderation, FAQs, contact, ticket ownership & audit passed.");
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
    { path: "/account/gallery", shot: "my-gallery" },
    { path: `/account/gallery/${seededAlbumId}`, shot: "gallery-album" },
    { path: `/gallery/share/${seededShareToken}`, shot: "shared-gallery" },
    { path: "/feedback", shot: "feedback" },
    { path: "/contact", shot: "contact" },
    { path: "/faq", shot: "faq" },
    { path: "/account/support", shot: "support" },
    { path: "/policies/privacy", shot: "policy-privacy" },
  ];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(origin + "/login", { waitUntil: "networkidle" });
    await page.fill("#login-email", cust1Email);
    await page.fill("#login-password", custPassword);
    await Promise.all([page.waitForURL("**/account"), page.click('button[type="submit"]')]);

    for (const route of ["/shop/products/portrait-frame", "/photography/weddings"]) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      await page.getByText("Write a review", { exact: true }).click();
      await page.selectOption("#review-rating", "4");
      if (route.startsWith("/shop")) await page.fill("#review-title", "Browser test");
      await page.fill("#review-quote", "Pending review from browser test");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      if (width === 390 || width === 1440) {
        await page.getByRole("button", { name: "Submit review" }).click();
        await page.getByText("Your review is awaiting approval.").waitFor();
      }
    }
    for (const item of routes) {
      await page.goto(origin + item.path, { waitUntil: "networkidle" });
      if (item.shot === "feedback" && width === 390) {
        await page.setInputFiles("#feedback-attachment", "apps/web/public/images/wedding-768.webp");
        await page.getByText(/Attached photo/).waitFor();
        await page.fill("#feedback-subject", "Attachment test");
        await page.fill("#feedback-message", "Feedback with private image");
        await page.getByRole("button", { name: "Submit feedback" }).click();
        await page.getByRole("heading", { name: "Attachment test" }).waitFor();
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${item.path} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${item.path} at ${width}px`);

      if ((width === 390 || width === 1440) && ["my-gallery", "gallery-album", "feedback", "contact", "faq", "support", "policy-privacy"].includes(item.shot)) {
        await page.screenshot({ path: `${output}/${item.shot}-${width}.png`, fullPage: true });
      }
    }

    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 08 responsive browser and axe matrix passed across all 8 viewports.");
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
