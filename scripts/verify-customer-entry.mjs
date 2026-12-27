import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import sharp from "sharp";
const browser = await chromium.launch({channel:"chrome"});
try {
  const context = await browser.newContext({baseURL:"http://127.0.0.1:3000"});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  for (const route of ["login","register","account","forgot-password","reset-password","verify-email"]) {
    await page.goto("/"+route);
    await page.locator("main h1").first().waitFor();
    await page.locator(".store-search input").waitFor();
    const entry = ["login","register","account"].includes(route);
    if (entry) {
      await page.locator(".entry-photo img").evaluate(img=>img.decode());
      await page.getByLabel("Show password").click();
      assert.equal(await page.locator('input[autocomplete$="-password"]').getAttribute("type"),"text");
      await page.getByLabel("Hide password").click();
      await page.locator(".entry-panel button[type=submit]").click();
      assert.ok(await page.locator(".entry-panel input:invalid").count());
      await page.locator(".entry-panel input").first().blur();
    }
    for(const width of [360,390,430,768,1024,1366,1440,1600]){
      await page.setViewportSize({width,height:900});
      await page.waitForTimeout(180);
      assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth-globalThis.innerWidth),0,route+width);
      if(entry && [390,1440,768].includes(width)){
        const shot=await page.screenshot({path:"artifacts/auth-"+route+width+".png"});
        await sharp(shot).resize(Math.min(740,width)).toFile("artifacts/look-"+route+width+".jpg");
        const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa"]).analyze();
        assert.deepEqual(axe.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[]);
      }
    }
    console.log(route,"8 widths passed");
  }
} finally {await browser.close();}
