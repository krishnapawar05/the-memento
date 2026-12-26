import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { setTimeout } from "node:timers/promises";

const origin = "http://127.0.0.1:4326";
const server = spawn(process.execPath, ["--env-file-if-exists=apps/api/.env","apps/api/dist/server.js"], {
  env: { ...process.env, PORT:"4326", HOST:"127.0.0.1", NODE_ENV:"preview", MEMENTO_SHOW_FIXTURES:"true" },
  stdio: "inherit",
});
let browser;
try {
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await fetch(origin+"/api/v1/health/ready").catch(()=>null))?.ok) break;
    await setTimeout(250);
  }
  assert.equal(server.exitCode,null);
  assert.equal((await fetch(origin+"/api/v1/health/ready")).status,200);
  assert.equal((await fetch(origin+"/api/v1/newsletter/subscribe",{method:"POST"})).status,403);
  for(const query of ["collection=prints","q=photo%20frames","category=personalised-gifts","category=photo-albums"]) {
    const result = await (await fetch(origin+"/api/v1/products?"+query)).json();
    assert.ok(result.items.length > 0,query);
  }
  browser = await chromium.launch({channel:"chrome"});
  await verifyCarousel(browser);
  const page = await browser.newPage({reducedMotion:"reduce"});
  page.setDefaultTimeout(12000);
  for (const [path,selector] of [
    ["/photography/weddings",".photo-hero"],["/portfolio","main img"],["/portfolio/weddings-editorial","main img"],
    ["/gallery","main img"],["/gallery/weddings-preview","main img"],["/about","main img"],
    ["/shop?collection=prints",".shop-card"],["/shop/products/portrait-frame/customise",".customise-layout"],
    ["/shop/products/heirloom-album",".product-detail-layout"],["/contact","main h1"],
  ]) {
    await page.goto(origin+path,{waitUntil:"networkidle"});
    await page.locator(selector).first().waitFor();
    for (const width of [360,390,430,768,1024,1366,1440,1600]) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth);
      assert.equal(overflow,0,path+" "+width);
    }
    console.log(path,"passed 8 widths");
  }
} finally {
  await browser?.close();
  server.kill();
}



async function verifyCarousel(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"no-preference"});
  await page.goto(origin,{waitUntil:"networkidle"});
  await page.getByRole('heading',{name:'Celebrate Your Forever'}).waitFor({timeout:10500});
  await page.getByRole('button',{name:'Pause slideshow'}).tap();
  await page.getByRole('button',{name:'Play slideshow'}).waitFor();
  const client=await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:314,y:180}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:98,y:180}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.getByRole('heading',{name:'Make Every Celebration Personal'}).waitFor({timeout:2500});
  console.log('Auto, pause and mobile swipe passed');
  for(const width of [360,390,430,768,1024,1366,1440,1600]){
  await page.setViewportSize({width,height:900});
  const heights=[];
  for(let i=1;i<=3;i++){
  await page.getByRole('button',{name:'Show slide '+i}).click();
  heights.push(await page.locator('.banner').evaluate(el=>el.offsetHeight));
  }
  assert.equal(new Set(heights).size,1,"Banner layout shift at "+width);
  }
  await page.locator('.save-item').first().click();
  await page.waitForURL('**/login',{timeout:5000});
  assert.ok(page.url().endsWith('/login'));
  await page.close();
}
