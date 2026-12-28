import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import sharp from "sharp";
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage({reducedMotion:"reduce"});
  await page.goto("http://127.0.0.1:5173/",{waitUntil:"domcontentloaded"});
  const panel = page.locator(".trending-frame");
  await panel.waitFor();
  const clips = panel.locator("video");
  assert.equal(await clips.count(),2);
  for(const width of [360,390,430,768,1024,1366,1440,1600]){
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth-globalThis.innerWidth),0);
    if([390,1440].includes(width)){
      await sharp(await panel.screenshot()).resize(Math.min(720,width)).toFile("artifacts/trending-"+width+".jpg");
    }
  }
  for(const video of await clips.all()){
    await video.evaluate(async el=>{
      el.muted=true;
      await el.play();
    });
    await page.waitForFunction(el=>el.currentTime>0.1 && el.videoWidth>0,await video.elementHandle());
    console.log(await video.evaluate(el=>[el.videoWidth,el.videoHeight,el.duration]));
  }
  assert.ok(await clips.first().evaluate(el=>el.paused));
  await panel.getByRole("link",{name:"View frame"}).click();
  await page.waitForURL("**/shop/products/red-thread-black-frame");
  await page.locator(".product-detail-layout").waitFor();
  console.log("Both clips and frame link passed");
} finally {await browser.close();}
