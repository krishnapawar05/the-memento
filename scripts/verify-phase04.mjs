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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 04 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase04_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);

const port = 4314;
const origin = `http://127.0.0.1:${port}`;
const output = "artifacts/phase-04";
const uploadDir = path.resolve(output, "private-uploads");
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];

const superEmail = "superadmin.p4@example.test";
const superPassword = "Super" + randomBytes(8).toString("hex") + "9";
const custEmail = "cust.p4@example.test";
const cust2Email = "cust2.p4@example.test";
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
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = response.status === 204 ? null : response.headers.get("content-type")?.includes("json") ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, expected, `${method} ${route}: expected ${expected}, got ${response.status} -> ${Buffer.isBuffer(payload) ? "[bin]" : JSON.stringify(payload)}`);
  return { payload, response, cookies: parseCookies(response) };
}

async function verifyBackend() {
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/provision-super-admin.ts"], {
    SUPER_ADMIN_EMAIL: superEmail, SUPER_ADMIN_NAME: "Phase 04 Super Admin", SUPER_ADMIN_PASSWORD: superPassword,
  });
  await runNode(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed-catalogue.ts"]);

  // 1. Public catalogue queries
  const cats = await api("/categories", 200);
  assert.equal(cats.payload.items.length, 10);
  const quote = { name:"Test Shopper",email:"preview@example.test",topic:"Wedding",message:"Initials on each mug",bulk:{quantity:25,eventDate:"2030-10-21",product:"Photo mugs"} };
  await api("/contact-enquiries",400,{method:"POST",body:{...quote,bulk:{...quote.bulk,quantity:0}}});
  const enquiry = await api("/contact-enquiries",201,{method:"POST",body:quote});
  const stored = await db.contactEnquiry.findUniqueOrThrow({where:{id:enquiry.payload.id}});
  assert.match(stored.message,/Photo mugs\nQuantity 25\nEvent date 2030-10-21/);
  const home = async () => (await api("/storefront",200)).payload.groups.flatMap(g=>g.products);
  const listings = await home();
  assert.equal(new Set(listings.map(p=>p.id)).size, 55);
  const first = listings[0];
  await db.product.update({where:{id:first.id},data:{status:"DRAFT"}});
  assert.ok(!(await home()).some(p=>p.id===first.id));
  await db.product.update({where:{id:first.id},data:{status:"PUBLISHED"}});
  assert.ok((await home()).some(p=>p.id===first.id));
  const cols = await api("/collections", 200);
  assert.ok(cols.payload.featured.length === 4);

  const all = await api("/products?limit=24", 200);
  assert.equal(all.payload.total, 55);
  const search = await api("/products?q=heirloom", 200);
  assert.equal(search.payload.items[0].slug, "heirloom-album");
  const filtered = await api("/products?category=photo-frames&material=Solid+Wood&sort=price-asc", 200);
  assert.deepEqual(filtered.payload.items.map(item=>item.slug), ["portrait-frame"]);
  const minMax = await api("/products?minPrice=100000&maxPrice=200000", 200);
  assert.ok(minMax.payload.items.every((p) => p.minPriceMinor >= 100000 && p.minPriceMinor <= 200000));
  const paged = await api("/products?limit=5&page=2", 200);
  assert.equal(paged.payload.items.length, 5);
  assert.equal(paged.payload.nextPage, 3);
  const compared = await api("/products/compare?slugs=portrait-frame,heirloom-album", 200);
  assert.equal(compared.payload.items.length, 2);

  const detail = await api("/products/portrait-frame", 200);
  assert.equal(detail.payload.variants.length, 3);
  assert.equal(detail.payload.reviews.length, 0);
  assert.ok(detail.payload.related.length >= 1);
  assert.ok(detail.payload.recommended.length >= 1);

  // Unapproved review hidden; approved visible.
  const review = await db.productReview.create({
    data: { productId: detail.payload.id, rating: 5, title: "Lovely", quote: "Synthetic test review.", attribution: "Test" },
  });
  assert.equal((await api("/products/portrait-frame", 200)).payload.reviews.length, 0);
  await db.productReview.update({ where: { id: review.id }, data: { approvedAt: new Date() } });
  assert.equal((await api("/products/portrait-frame", 200)).payload.reviews.length, 1);
  await db.productReview.update({ where: { id: review.id }, data: { hidden: true } });

  // 2. Register two customers via API.
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Cust One", email: custEmail, password: custPassword } });
  await api("/auth/register", 202, { method: "POST", body: { displayName: "Cust Two", email: cust2Email, password: custPassword } });
  const c1 = await api("/auth/login", 200, { method: "POST", body: { email: custEmail, password: custPassword } });
  const c2 = await api("/auth/login", 200, { method: "POST", body: { email: cust2Email, password: custPassword } });

  // 3. Wishlist & recently viewed
  await api("/me/wishlist", 401);
  await api(`/me/wishlist/${detail.payload.id}`, 200, { method: "PUT", cookies: c1.cookies, csrf: c1.cookies.memento_csrf });
  const w1 = await api("/me/wishlist", 200, { cookies: c1.cookies });
  assert.equal(w1.payload.items.length, 1);
  const w2 = await api("/me/wishlist", 200, { cookies: c2.cookies });
  assert.equal(w2.payload.items.length, 0);
  await api("/me/recently-viewed", 204, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { productId: detail.payload.id } });
  const rv = await api("/me/recently-viewed", 200, { cookies: c1.cookies });
  assert.equal(rv.payload.items.length, 1);

  // 4. Private upload validation & ownership
  const highResBuf = await sharp({ create: { width: 1600, height: 2000, channels: 3, background: { r: 232, g: 222, b: 210 } } }).jpeg().toBuffer();
  const lowResBuf = await sharp({ create: { width: 400, height: 400, channels: 3, background: { r: 200, g: 180, b: 160 } } }).jpeg().toBuffer();
  const tinyBuf = await sharp({ create: { width: 100, height: 100, channels: 3, background: { r: 200, g: 180, b: 160 } } }).png().toBuffer();

  await api("/uploads", 422, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "fake.jpg", dataBase64: Buffer.from("not actually an image file at all").toString("base64") } });
  await api("/uploads", 422, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "tiny.png", dataBase64: tinyBuf.toString("base64") } });

  const highUpload = await api("/uploads", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "portrait.jpg", dataBase64: highResBuf.toString("base64") } });
  assert.equal(highUpload.payload.widthPx, 1600);
  const lowUpload = await api("/uploads", 201, { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf, body: { filename: "small.jpg", dataBase64: lowResBuf.toString("base64") } });

  // Ownership check on private file streaming
  await api(`/uploads/${highUpload.payload.id}/file`, 401);
  await api(`/uploads/${highUpload.payload.id}/file`, 404, { cookies: c2.cookies });
  const fetchedFile = await api(`/uploads/${highUpload.payload.id}/file`, 200, { cookies: c1.cookies });
  assert.equal(fetchedFile.response.headers.get("cache-control"), "private, no-store");
  assert.equal(fetchedFile.response.headers.get("x-content-type-options"), "nosniff");

  // 5. Server-side print quality checks
  const variant8x10 = detail.payload.variants[0]; // requires 1200x1500
  const passCust = await api("/customisations", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { productId: detail.payload.id, variantId: variant8x10.id, uploadId: highUpload.payload.id, customText: "2026", fontFamily: "Playfair Display", textColour: "#171717", crop: { x: 0, y: 0, zoom: 1, rotation: 0 } },
  });
  assert.equal(passCust.payload.printCheckStatus, "PASSED");

  const edits = { width: 1200, height: 1500, brightness: 108, contrast: 112, colour: 104, warmth: 4, sharpness: 28, upscale: true };
  const edited = { productId: detail.payload.id, variantId: variant8x10.id, uploadId: lowUpload.payload.id, crop: { x: 8, y: 4, zoom: 1, rotation: 90, edits } };
  const enhanced = await api("/customisations", 201, {method:"POST", cookies:c1.cookies, csrf:c1.cookies.memento_csrf, body:edited});
  assert.equal(enhanced.payload.printCheckStatus,"FAILED");
  assert.deepEqual(enhanced.payload.cropJson.edits,edits);
  await api("/customisations",400,{method:"POST",cookies:c1.cookies,csrf:c1.cookies.memento_csrf,body:{...edited,crop:{...edited.crop,edits:{...edits,width:99999}}}});

  const zoomFailCust = await api("/customisations", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { productId: detail.payload.id, variantId: variant8x10.id, uploadId: highUpload.payload.id, customText: "Zoomed", fontFamily: "Inter", textColour: "#171717", crop: { x: 0, y: 0, zoom: 3, rotation: 0 } },
  });
  assert.equal(zoomFailCust.payload.printCheckStatus, "FAILED");

  const lowFailCust = await api("/customisations", 201, {
    method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf,
    body: { productId: detail.payload.id, variantId: variant8x10.id, uploadId: lowUpload.payload.id, customText: "Low", fontFamily: "Georgia", textColour: "#171717", crop: { x: 0, y: 0, zoom: 1, rotation: 0 } },
  });
  assert.equal(lowFailCust.payload.printCheckStatus, "FAILED");
  const post = { method: "POST", cookies: c1.cookies, csrf: c1.cookies.memento_csrf };
  const draft = await api("/customisations", 201, {
    ...post, body: { ...edited, uploadId: null, customText: "Draft" },
  });
  const addDesign = (id, status) => api("/cart/items", status, {
    ...post, body: { variantId: variant8x10.id, quantity: 1, customisationId: id },
  });
  await addDesign(draft.payload.id, 422);
  await addDesign(lowFailCust.payload.id, 422);
  const bag = await addDesign(passCust.payload.id, 201);
  const address = await api("/me/addresses", 201, {
    ...post, body: { label: "Home", recipientName: "Buyer One", phone: "+91 9999988888", line1: "10 Park Street", city: "Bengaluru", state: "KA", postalCode: "560001", country: "IN", isDefault: true },
  });
  const purchase = await api("/checkout", 201, {
    ...post, extraHeaders: { "Idempotency-Key": "custom_" + randomBytes(8).toString("hex") },
    body: { cartVersion: bag.payload.version, addressId: address.payload.id, deliveryOptionId: "standard", paymentMethod: "COD", policyAccepted: true },
  });
  assert.equal(purchase.payload.orderStatus, "CONFIRMED");
  const line = await db.orderItem.findFirstOrThrow({where:{orderId:purchase.payload.orderId}});
  assert.equal(line.customisationSnapshot.uploadId, highUpload.payload.id);
  assert.deepEqual(line.customisationSnapshot.cropJson, passCust.payload.cropJson);
  await api(`/customisations/${passCust.payload.id}`, 404, { cookies: c2.cookies });

  // 6. Admin catalogue & inventory management RBAC + audit
  await api("/admin/products", 403, { cookies: c1.cookies });
  await api("/admin/inventory", 403, { cookies: c1.cookies });

  const superLogin = await api("/auth/super-admin/login", 200, { method: "POST", body: { email: superEmail, password: superPassword } });
  const catId = (await db.productCategory.findUniqueOrThrow({ where: { slug: "photo-frames" } })).id;
  const createdProd = await api("/admin/products", 201, {
    method: "POST", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    extraHeaders: { "X-Change-Reason": "Phase 04 test product" },
    body: { slug: "audit-frame-test", name: "Audit Frame", subtitle: "Test", description: "Test description", categoryId: catId, position: 99, status: "DRAFT", featured: false, trending: false, newArrival: false, bestSeller: false, tags: [], seoTitle: null, seoDescription: null, customisable: false },
  });
  await api("/products/audit-frame-test", 404); // DRAFT hidden from public
  await api(`/admin/products/${createdProd.payload.id}`, 200, {
    method: "DELETE", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    extraHeaders: { "X-Change-Reason": "Phase 04 archive test", "If-Match": createdProd.response.headers.get("etag") },
  });

  const invList = await api("/admin/inventory", 200, { cookies: superLogin.cookies });
  assert.ok(invList.payload.items.length > 0);
  const stock = [...invList.payload.items];
  let next = invList.payload.nextPage;
  while(next) {
    const result = await api("/admin/inventory?page="+next,200,{cookies:superLogin.cookies});
    stock.push(...result.payload.items);
    next = result.payload.nextPage;
  }
  const invTarget = stock.find(i=>i.variantId===variant8x10.id);
  assert.ok(invTarget);
  const invGet = await db.inventory.findUniqueOrThrow({ where: { variantId: variant8x10.id } });
  await api(`/admin/inventory/${variant8x10.id}`, 200, {
    method: "PUT", cookies: superLogin.cookies, csrf: superLogin.cookies.memento_csrf,
    extraHeaders: { "X-Change-Reason": "Phase 04 stock count update", "If-Match": `"${invGet.updatedAt.toISOString()}"` },
    body: { onHand: invTarget.onHand + 5, reorderPoint: 5 },
  });

  const auditRows = await db.adminActivityLog.findMany({ where: { module: { in: ["products", "inventory"] } } });
  assert.equal(auditRows.length, 3);
  console.info("Phase 04 backend catalogue, wishlist, uploads, print checks, RBAC and audit passed.");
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
    "/shop",
    "/shop/category/photo-frames",
    "/shop/compare?slugs=portrait-frame,heirloom-album",
    "/shop/products/portrait-frame",
    "/shop/products/portrait-frame/customise",
    "/account/wishlist",
  ];
  const results = [];

  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // Sign in so wishlist page renders live items.
    await page.goto(origin + "/login", { waitUntil: "networkidle" });
    await page.fill("#login-email", custEmail);
    await page.fill("#login-password", custPassword);
    await Promise.all([page.waitForURL("**/account"), page.click('button[type="submit"]')]);

    if (width === 390 || width === 1440) {
      await page.goto(origin + "/shop/products/red-thread-black-frame/customise", { waitUntil: "networkidle" });
      await page.fill("#cust-text", "Memory " + width);
      await page.getByRole("button", {name:"Save draft"}).click();
      await page.getByText(/Draft saved/).first().waitFor();
      await page.reload({ waitUntil: "networkidle" });
      await page.getByRole("button", {name:"Continue editing"}).first().click();
      await page.getByText(/Design reopened/).waitFor();
      assert.equal(await page.inputValue("#cust-text"), "Memory " + width);
      const buffer = await sharp({ create: { width: 1600, height: 2000, channels: 3, background: "red" } }).jpeg().toBuffer();
      await page.setInputFiles("#cust-photo", {name:"photo.jpg", mimeType:"image/jpeg", buffer});
      await page.getByRole("button", {name:"Save personalised design"}).click();
      const buy = page.getByRole("button", {name:"Buy now"}).first();
      await page.locator(".account-panel").first().getByText("Ready to order").waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false);
      await page.reload({ waitUntil: "networkidle" });
      const firstDesign = page.locator(".account-panel").first();
      await firstDesign.getByRole("button", {name:"Continue editing"}).click();
      await page.getByText(/Photo attached/).waitFor();
      assert.equal(await page.inputValue("#cust-text"), "Memory " + width);
      if (width === 390) {
        await buy.click();
        await page.waitForURL("**/checkout");
      } else {
        await firstDesign.getByRole("button", {name:"Add design to bag"}).click();
        await page.waitForURL("**/cart");
        await page.getByText(/Personalised · Memory 1440/).waitFor();
      }
    }

    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow on ${route} at ${width}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      assert.deepEqual(axe.violations.map((v) => v.id), [], `Axe violations on ${route} at ${width}px`);

      if (width === 390 || width === 1440) {
        if (["/shop", "/shop/products/portrait-frame", "/shop/products/portrait-frame/customise"].includes(route)) {
          await page.screenshot({ path: `${output}/${route.replace(/[/?=&]/g, "_")}-${width}.png`, fullPage: true });
        }
      }
    }

    await page.goto(origin + "/super-admin/login", { waitUntil:"networkidle" });
    await page.fill('input[type="email"]',superEmail);
    await page.fill('input[type="password"]',superPassword);
    await Promise.all([page.waitForURL("**/super-admin"),page.click('button[type="submit"]')]);
    await page.goto(origin+"/admin/products",{waitUntil:"networkidle"});
    await page.getByLabel("Product to edit").waitFor();
    if (width===360) {
      await page.getByLabel("Product to edit").selectOption({label:"The Portrait Frame"});
      await page.getByLabel("Product name", { exact: true }).fill("QA Portrait Frame");
      await page.getByLabel("Change reason").fill("Verify storefront refresh");
      await page.getByRole("button",{name:"Save product"}).click();
      await page.getByText("Product saved.").waitFor();
      assert.ok((await api("/storefront",200)).payload.groups.flatMap(g=>g.products).some(p=>p.name==="QA Portrait Frame"));
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join("; ")}`);
    results.push({ width, routes: routes.length, result: "pass" });
    await context.close();
  }

  await writeFile(`${output}/results.json`, JSON.stringify({ api: "pass", viewports: results }, null, 2));
  console.info("Phase 04 responsive browser and axe matrix passed across all 8 viewports.");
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
