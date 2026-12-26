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
assert.ok(process.env.DATABASE_URL, "Configure a development DATABASE_URL before running Phase 02 checks");
const url = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Verification uses an isolated schema in a local database");
const schema = "phase02_test_" + randomBytes(8).toString("hex");
url.searchParams.set("schema", schema);
const origin = "http://127.0.0.1:4312";
const output = "artifacts/phase-02";
const widths = [360, 390, 430, 768, 1024, 1366, 1440, 1600];
const env = {
  ...process.env, NODE_ENV: "test", DATABASE_URL: url.toString(), MEMENTO_SHOW_FIXTURES: "true",
  MEMENTO_ADMIN_ORIGIN: origin, PORT: "4312", HOST: "127.0.0.1",
};
const db = new PrismaClient({ datasourceUrl: url.toString() });
let server;
let browser;

async function command(args) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [status] = await once(child, "exit");
  assert.equal(status, 0, args.join(" "));
}

async function api(path, expected, options) {
  const response = await fetch(origin + "/api/v1" + path, options);
  const body = await response.json();
  assert.equal(response.status, expected, path + ": " + JSON.stringify(body));
  return { body, response };
}

async function establishStaff(role, permission, label) {
  const identity = await db.user.create({
    data: { displayName: label, email: role + "@example.test", roles: { create: { role: { create: {
      code: role, permissions: { create: { permission: { connectOrCreate: { where: { code: permission }, create: { code: permission } } } } },
    } } } } },
  });
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: { userId: identity.id, tokenDigest: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 3600000) },
  });
  return "memento_session=" + token;
}

async function verifyApi() {
  const serviceList = (await api("/services", 200)).body.items;
  assert.deepEqual(serviceList.map((item) => item.slug), [
    "weddings", "pre-wedding", "engagement", "birthday", "maternity", "baby",
    "family", "couple", "portraits", "fashion", "corporate", "custom",
  ]);
  const wedding = (await api("/services/weddings", 200)).body;
  assert.equal(wedding.packages[0].amountMinor, 1200000);
  assert.equal(wedding.packages[0].fixture, true);
  assert.equal(wedding.addOns.length, 1);
  assert.equal(wedding.reviews.length, 0);
  assert.equal((await api("/portfolio?category=fashion", 200)).body.items.length, 1);
  await api("/portfolio/weddings-editorial", 200);
  await api("/content/about", 200);
  await api("/services/unknown-service", 404);
  await api("/galleries?page=invalid", 400);
  const first = (await api("/galleries?limit=9", 200)).body;
  const second = (await api("/galleries?limit=9&page=2", 200)).body;
  assert.equal(first.items.length, 9);
  assert.equal(first.nextPage, 2);
  assert.equal(second.items.length, 5);
  assert.equal((await api("/galleries?category=product-photography", 200)).body.items.length, 1);
  assert.equal((await api("/galleries?category=events", 200)).body.items.length, 1);
  assert.ok(!second.items.some((item) => first.items.some((earlier) => earlier.id === item.id)));
  await api("/gallery-images/" + first.items[0].id, 200);

  const service = await db.photographyService.findUniqueOrThrow({ where: { slug: "weddings" } });
  const privateAlbum = await db.galleryAlbum.create({
    data: { slug: "private-check", title: "Private check", description: "Test-only album", visibility: "PRIVATE", status: "PUBLISHED", serviceId: service.id },
  });
  const privateImage = await db.galleryImage.create({
    data: { albumId: privateAlbum.id, assetId: service.coverId, caption: "Private check", status: "PUBLISHED" },
  });
  await api("/galleries?album=private-check", 404);
  await api("/gallery-images/" + privateImage.id, 404);
  const draftAlbum = await db.galleryAlbum.create({
    data: { slug: "draft-check", title: "Draft check", description: "Test-only album", visibility: "PUBLIC", serviceId: service.id },
  });
  await api("/galleries?album=" + draftAlbum.slug, 404);
  const uncleared = await db.mediaAsset.create({
    data: { stem: "uncleared-check", alt: "Test only", width: 768, height: 512, variantWidths: [768] },
  });
  const publishedAlbum = await db.galleryAlbum.findUniqueOrThrow({ where: { slug: "weddings-preview" } });
  const unclearedImage = await db.galleryImage.create({
    data: { albumId: publishedAlbum.id, assetId: uncleared.id, caption: "Uncleared check", status: "PUBLISHED" },
  });
  await api("/gallery-images/" + unclearedImage.id, 404);
  const pendingReview = await db.serviceReview.create({
    data: { serviceId: service.id, rating: 5, quote: "Synthetic verification review.", attribution: "Verification fixture" },
  });
  assert.equal((await api("/services/weddings", 200)).body.reviews.length, 0);
  await db.serviceReview.update({ where: { id: pendingReview.id }, data: { approvedAt: new Date() } });
  assert.equal((await api("/services/weddings", 200)).body.reviews.length, 1);
  await db.serviceReview.update({ where: { id: pendingReview.id }, data: { hidden: true } });

  const staff = await establishStaff("photography_operator", "photography.manage", "Photography verification");
  const restricted = await establishStaff("gallery_operator", "gallery.manage", "Gallery verification");
  const body = {
    slug: "audit-check", title: "Audit check", summary: "Test-only photography service", introduction: "Test-only introduction",
    position: 40, status: "DRAFT", coverId: service.coverId,
  };
  function write(method, cookie, data, extra = {}) {
    return { method, headers: { cookie, origin, "Content-Type": "application/json", "X-Change-Reason": "Phase 02 isolated verification", ...extra }, body: data ? JSON.stringify(data) : undefined };
  }
  const resource = "/admin/services";
  await api(resource, 401);
  await api(resource, 403, write("POST", restricted, body));
  await api(resource, 403, write("POST", staff, body, { origin: "https://example.test" }));
  await api(resource, 400, write("POST", staff, { ...body, position: -1 }));
  assert.equal(await db.adminActivityLog.count(), 0);
  const created = await api(resource, 201, write("POST", staff, body));
  const itemPath = resource + "/" + created.body.id;
  await api("/services/audit-check", 404);
  await api(itemPath, 428, write("PUT", staff, body));
  await api(itemPath, 412, write("PUT", staff, body, { "If-Match": '"old"' }));
  const published = await api(itemPath, 200, write("PUT", staff, { ...body, status: "PUBLISHED" }, { "If-Match": created.response.headers.get("etag") }));
  await api("/services/audit-check", 200);
  await api(itemPath, 200, write("DELETE", staff, undefined, { "If-Match": published.response.headers.get("etag") }));
  await api("/services/audit-check", 404);
  const audit = await db.adminActivityLog.findMany({ orderBy: { createdAt: "asc" } });
  assert.deepEqual(audit.map((entry) => entry.action), ["create", "update", "archive"]);
  assert.equal(audit[1].previousValue.status, "DRAFT");
  assert.equal(audit[1].newValue.status, "PUBLISHED");
  assert.equal(audit[2].newValue.status, "ARCHIVED");
  assert.equal(audit[0].actorName, "Photography verification");
  await assert.rejects(db.adminActivityLog.delete({ where: { id: audit[0].id } }), /append-only/i);
  await assert.rejects(db.adminActivityLog.update({ where: { id: audit[0].id }, data: { reason: "change" } }), /append-only/i);
  const packageBody = {
    serviceId: service.id, slug: "api-check", title: "Package verification", description: "Test-only package",
    position: 10, status: "PUBLISHED", amountMinor: 12345, currency: "INR", durationMinutes: 60,
    features: ["Session coverage"],
  };
  await api("/admin/service-packages", 400, write("POST", staff, { ...packageBody, currency: null }));
  const staffPackage = await api("/admin/service-packages", 201, write("POST", staff, packageBody));
  assert.ok((await api("/services/weddings", 200)).body.packages.some((item) => item.slug === "api-check"));
  await api("/admin/service-packages/" + staffPackage.body.id, 200,
    write("DELETE", staff, undefined, { "If-Match": staffPackage.response.headers.get("etag") }));
  assert.ok(!(await api("/services/weddings", 200)).body.packages.some((item) => item.slug === "api-check"));
  await api("/admin/gallery-albums", 403, write("POST", staff, {}));
  const staffAlbum = await api("/admin/gallery-albums", 201, write("POST", restricted, {
    slug: "managed-gallery-check", title: "Managed gallery verification", description: "Test-only gallery",
    serviceId: service.id, position: 10, status: "PUBLISHED", visibility: "PRIVATE", categorySlug: null,
  }));
  await api("/galleries?album=" + staffAlbum.body.slug, 404);
  console.info("API, publication boundaries, staff permissions and append-only audit passed.");
  const projects = (await api("/portfolio?limit=24", 200)).body.items;
  const albums = [...new Map([...first.items, ...second.items].map(({ album }) => [album.slug, album])).values()];
  return [
    ...serviceList.map((item) => ["/photography/" + item.slug, item.title]),
    ...serviceList.map((item) => ["/photography/" + item.slug + "/book", "Booking information"]),
    ...projects.map((item) => ["/portfolio/" + item.slug, item.title]),
    ...albums.map((item) => ["/gallery/" + item.slug, item.title]),
  ];
}

async function accessibility(page, label) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  assert.deepEqual(result.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })), [], label);
}

async function layout(page, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + " overflow");
  const clipped = await page.locator("main h1, main .ui-button, main .photo-filters button, main .photo-caption").evaluateAll((elements) =>
    elements.filter((node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 2);
    }).map((node) => node.textContent));
  assert.deepEqual(clipped, [], label + " clipping");
}

const routes = [
  ["/photography", "Photography for every chapter.", "services"],
  ["/photography/weddings", "Wedding", "service"],
  ["/photography/weddings/book?package=sample-session", "Booking information", "booking"],
  ["/portfolio", "Stories in photographs.", "portfolio"],
  ["/portfolio/weddings-editorial", "Under the marigolds", "project"],
  ["/gallery", "A closer look.", "gallery"],
  ["/gallery/weddings-preview", "Under the marigolds", "album"],
  ["/about", "Make a moment last.", "about"],
];

async function verifyViewport(width, variants) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", isMobile: width < 600, hasTouch: width < 600 });
  const page = await context.newPage();
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  try {
    for (const [route, heading, name] of routes) {
      await page.goto(origin + route);
      await page.getByRole("heading", { level: 1, name: heading, exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await layout(page, width + "px " + route);
      for (const image of await page.locator("main img").all()) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((element) => element.decode());
      }
      await page.evaluate(() => scrollTo(0, 0));
      await accessibility(page, width + "px " + route);
      if ((width === 390 || width === 1440) && name !== "booking") {
        await page.screenshot({ path: output + "/" + name + "-" + width + ".png", animations: "disabled" });
      }
    }

    await page.goto(origin + "/portfolio");
    await page.getByRole("button", { name: "Fashion", exact: true }).click();
    await page.getByRole("heading", { name: "Lines and textures" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Under the marigolds" }).count(), 0);
    await page.goto(origin + "/gallery");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByText("Page 2", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Masonry", exact: true }).click();
    await page.getByRole("button", { name: "Masonry", exact: true, pressed: true }).waitFor();
    await layout(page, width + "px masonry");
    await page.getByRole("button", { name: "Wedding", exact: true }).click();
    const trigger = page.getByRole("button", { name: /Under the marigolds/ });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Under the marigolds" });
    await dialog.waitFor();
    await page.keyboard.press("ArrowRight");
    const second = page.getByRole("dialog", { name: "A quiet walk after the ceremony" });
    await second.waitFor();
    await second.getByText("Share photograph", { exact: true }).click();
    const share = await second.getByLabel("Photograph link").inputValue();
    assert.ok(share.includes("/gallery/weddings-preview?photo="));
    assert.ok((await second.getByRole("link", { name: "Share to WhatsApp" }).getAttribute("href")).startsWith("https://wa.me/"));
    if (width === 390 || width === 1440) await accessibility(page, width + "px fullscreen lightbox");
    await page.keyboard.press("Escape");
    await second.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.classList.contains("photo-tile") && document.activeElement.textContent.includes("Under the marigolds"));
    await page.goto(share);
    await second.waitFor();
    await page.keyboard.press("Escape");
    const canonical = new Set(routes.map(([route]) => route.split("?")[0]));
    const additional = variants.filter(([route]) => !canonical.has(route));
    for (const [route, heading] of additional) {
      await page.goto(origin + route, { waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { level: 1, name: heading, exact: true }).waitFor();
      await layout(page, width + "px " + route);
    }
    assert.deepEqual(browserErrors, []);
    console.info("%d px passed %d routes and gallery/portfolio interactions", width, routes.length + additional.length);
    return { width, routes: routes.length + additional.length, result: "pass" };
  } finally {
    await context.close();
  }
}

try {
  await mkdir(output, { recursive: true });
  await command(["node_modules/prisma/build/index.js", "migrate", "deploy", "--schema", "apps/api/prisma/schema.prisma"]);
  await command(["node_modules/tsx/dist/cli.mjs", "apps/api/prisma/seed.ts"]);
  server = spawn(process.execPath, ["apps/api/dist/server.js"], { env, stdio: "inherit" });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    ready = await fetch(origin + "/api/v1/health/live").then((response) => response.ok, () => false);
    if (ready || server.exitCode !== null) break;
    await setTimeout(200);
  }
  assert.ok(ready, "Run the production build before Phase 02 verification.");
  const variants = await verifyApi();
  const executablePath = process.env.BROWSER_PATH ?? [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
  browser = await chromium.launch({ executablePath, headless: true });
  const results = [];
  for (const width of widths) results.push(await verifyViewport(width, variants));
  await writeFile(output + "/results.json", JSON.stringify({ api: "pass", viewports: results }, null, 2) + "\n");
} finally {
  await browser?.close();
  if (server && server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  try {
    // Only the unique schema created for this test run is removed.
    if (/^phase02_test_[a-f0-9]{16}$/.test(schema)) await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  } finally {
    await db.$disconnect();
  }
}
