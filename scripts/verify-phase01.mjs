import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright-core";

const widths = [1440, 390, 360, 430, 768, 1024, 1366, 1600];
const origin = process.env.PHASE01_ORIGIN ?? "http://127.0.0.1:4310";
const executablePath = process.env.BROWSER_PATH ?? [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);

const server = process.env.PHASE01_ORIGIN ? null : spawn(
  process.execPath, ["--env-file-if-exists=apps/api/.env", "apps/api/dist/server.js"],
  { env: { ...process.env, HOST: "127.0.0.1", PORT: new URL(origin).port }, stdio: "inherit" },
);
const artifacts = "artifacts/phase-01";

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const response = await fetch(origin + "/api/v1/health/live").catch(() => null);
    if (response?.ok) return response;
    if (server && server.exitCode !== null) break;
    await setTimeout(200);
  }
  throw new Error("Phase 01 server did not start. Run npm run build before verification.");
}

async function checkAxe(page, label) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  assert.deepEqual(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), [], label);
}

async function checkLayout(page, width) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  const issue = await page.evaluate(() => {
    if (document.documentElement.scrollWidth > window.innerWidth) return "page overflow " + [...document.querySelectorAll("body *")].filter(el => el.getBoundingClientRect().right > innerWidth+1).slice(0,4).map(el => el.className).join(",");
    const items = [...document.querySelectorAll("header a, header button, .banner button, .category-grid a, .buy, .save-item, .newsletter-form input, .newsletter-form button, footer nav a")];
    const visible = items.map((item) => ({ item, box: item.getBoundingClientRect() })).filter(({ box }) => box.width && box.height);
    const clipped = visible.find(({ box }) => box.left < -1 || box.right > window.innerWidth + 1);
    if (clipped) return "clipped control: " + clipped.item.textContent;
    const overlap = visible.find(({ box }, index) => visible.slice(index + 1).some(({ box: peer }) =>
      Math.min(box.right, peer.right) - Math.max(box.left, peer.left) > 2 &&
      Math.min(box.bottom, peer.bottom) - Math.max(box.top, peer.top) > 2));
    return overlap ? "overlapping controls: " + overlap.item.textContent : null;
  });
  assert.equal(issue, null, width + "px");
}

const report = [];
let browser;
try {
  await mkdir(artifacts, { recursive: true });
  const health = await waitForServer();
  assert.deepEqual(await health.json(), { status: "ok" });
  const missingApi = await fetch(origin + "/api/v1/unknown");
  assert.equal(missingApi.status, 404);
  assert.equal((await missingApi.json()).error.code, "NOT_FOUND");
  assert.equal((await fetch(origin + "/images/missing.webp")).status, 404);

  browser = await chromium.launch({args:process.env.MEMENTO_SOFTWARE_RENDERING ? ["--disable-gpu"] : [], executablePath, headless: true });
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 900 }, reducedMotion: "reduce",
      isMobile: width < 600, hasTouch: width < 600,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

    const response = await page.goto(origin, { waitUntil: "networkidle" });
    assert.equal(response?.status(), 200);
    await page.evaluate(() => document.fonts.ready);
    await checkLayout(page, width);
    const groups = (await (await fetch(origin+"/api/v1/storefront")).json()).groups;
    const products = groups.flatMap(group=>group.products);
    assert.equal(groups.length,10);
    assert.ok(groups.every(group=>group.products.length === (group.slug === "photo-frames" ? 10 : 5)));
    assert.equal(products.length, 55);
    for (const field of ["id","slug","name"]) assert.equal(new Set(products.map(p=>p[field])).size, 55);
    assert.equal(new Set(products.map(p=>p.image.asset.stem)).size, 55);
    assert.equal(await page.locator(".store-item").count(), 55);
    assert.deepEqual(await page.locator(".item-link").evaluateAll(links=>links.map(a=>a.getAttribute("href")).sort()),products.map(p=>"/shop/products/"+p.slug).sort());
    assert.equal(await page.locator(".save-item").count(), 55);
    assert.equal(await page.locator(".buy").count(), 55);
    if (width===1440) {
      const skus = new Set();
      for(const item of products) {
        const detail = await (await fetch(origin+"/api/v1/products/"+item.slug)).json();
        assert.equal(detail.id,item.id);
        for(const variant of detail.variants){ assert.ok(variant.sku && !skus.has(variant.sku)); skus.add(variant.sku); }
        assert.equal(Math.min(...detail.variants.map(v=>v.effectivePriceMinor)),item.minPriceMinor);
      }
    }
    const categoryLinks = page.locator(".pick-list a");
    assert.deepEqual(await categoryLinks.evaluateAll(links => links.map(link => link.pathname)),
      groups.map(group => "/shop/category/" + group.slug));
    await page.locator(".pick-all").click();
    await page.locator(".pick-list.expanded").waitFor();
    assert.equal(await page.locator(".pick-list").evaluate(el => el.scrollWidth - el.clientWidth), 0);
    await page.locator(".pick-all").click();
    await page.locator(".pick-list.expanded").waitFor({state:"detached"});
    const imageCount=await page.locator("main img").count();
    await page.locator("main img").evaluateAll(images=>Promise.all(images.map(img=>{ img.loading="eager";return img.decode(); })));
    await page.screenshot({path:artifacts+"/home-"+width+".png",fullPage:true,animations:"disabled"});
    await checkLayout(page,width);
    await checkAxe(page,width+" homepage");
    for (let slide=1;slide<=3;slide++) {
      await page.getByRole("button",{name:"Show slide "+slide}).click();
      await page.locator(".banner-art img").evaluate(img=>img.decode());
      await checkLayout(page,width);
    }
    await page.getByRole("button",{name:"Next banner"}).click();
    await page.locator(".category-grid a[href*=photo-mugs]").click();
    assert.equal(new URL(page.url()).hash,"#photo-mugs");
    await page.locator(".category-grid a:not(:first-child)[aria-current=true]").waitFor();
    assert.equal(await page.locator(".store-item").count(),groups.find(g=>g.slug==="photo-mugs").products.length);
    await page.locator(".all-products").click();
    await page.locator(".store-item").nth(products.length-1).waitFor();
    assert.equal(await page.locator(".store-item").count(),products.length);
    await page.getByRole("button",{name:"Add to Cart"}).first().click();
    await page.locator(".header-cart small").filter({hasText:"1"}).waitFor();
    await page.getByRole("button",{name:"Request a quote"}).click();
    const dialog=page.getByRole("dialog");
    await dialog.getByLabel("Preferred product").fill("Return gifts");
    await dialog.getByLabel("Quantity").fill("24");
    await dialog.getByLabel("Event date").fill("2030-11-12");
    await dialog.getByLabel("Full name").fill("Preview QA");
    await dialog.getByLabel("Email address").fill("preview@example.test");
    await dialog.getByLabel("Customisation requirements").fill("Initials on gifts");
    if(width===360) await checkAxe(page,"Enquiry");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    if(width<=1170) {
      await page.getByRole("button",{name:"Open menu"}).click();
      await page.getByRole("dialog").getByText("Track orders").waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({state:"hidden"});
    }
    const search=page.getByRole("searchbox");
    await search.fill("Heirloom");
    await search.press("Enter");
    await page.locator(".shop-card-title").filter({hasText:"Heirloom"}).first().click();
    await page.locator(".product-detail-layout").waitFor();
    await checkLayout(page,width);
    await page.goto(origin + "/photography", {waitUntil:"networkidle"});
    assert.ok(await page.locator("main img").count() >= 12);
    await checkLayout(page,width);
    await page.goto(origin);
    const input = page.getByLabel("Email address");
    const subscribe = page.getByRole("button", { name: "Subscribe" });
    await input.fill("not-an-email");
    await subscribe.click();
    assert.equal(await input.evaluate((element) => element.validity.valid), false);
    await page.route("**/api/v1/newsletter/subscribe", route => route.fulfill({json:{message:"Test subscription"}}));
    await input.fill("preview@example.test");
    await subscribe.click();
    await page.getByRole("status").getByText("Test subscription").waitFor();
    assert.equal(await input.inputValue(), "");
    assert.deepEqual(errors, [], width + "px browser errors");
    report.push({ viewport: width, home: "pass", photography: "pass", interactions: "pass", axe: "pass", images: imageCount });
    console.info("%d px passed", width);
    await context.close();
  }

  const unknown = await browser.newPage();
  await unknown.goto(origin + "/unmapped-preview-path");
  await unknown.getByRole("heading", { name: "We couldn’t find that page." }).waitFor();
  await unknown.close();
  await writeFile(artifacts + "/results.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser?.close();
  server?.kill();
}
