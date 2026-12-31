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
  browser = await chromium.launch({args:process.env.MEMENTO_SOFTWARE_RENDERING ? ["--disable-gpu"] : [],channel:"chrome"});
  await verifyCarousel(browser);
  const page = await browser.newPage({reducedMotion:"reduce"});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",message=>{if(message.text().includes("Content Security Policy")) errors.push(message.text());});
  for (const [path,selector] of [
    ["/","main .store-item"],["/photography",".package-link"],["/shop","main .shop-card"],
    ["/photography/weddings/book","main h1"],["/studio","main h1"],["/offers","main h1"],
    ["/rewards","main h1"],["/rewards/games","main h1"],["/rewards/watch","main h1"],
    ["/cart","main h1"],["/checkout","main h1"],["/account/orders","main h1"],
    ["/account/bookings","main h1"],["/account/gallery","main h1"],["/account/coins","main h1"],
    ["/account/wishlist","main h1"],["/account","main h1"],["/feedback","main h1"],
    ["/faq","main h1"],["/login","main h1"],["/register","main h1"],
    ...["privacy","shipping","terms","refunds"].map(name=>["/policies/"+name,"main h1"]),
    ["/photography/weddings",".photo-hero"],["/portfolio","main img"],["/portfolio/weddings-editorial","main img"],
    ["/gallery","main img"],["/gallery/weddings-preview","main img"],["/about","main img"],
    ["/shop?collection=prints",".shop-card"],["/shop/products/portrait-frame/customise",".customise-layout"],
    ["/shop/products/heirloom-album",".product-detail-layout"],["/contact","main h1"],
  ]) {
    await page.goto(origin+path,{waitUntil:"networkidle"});
    console.log("Checking",path);
    await page.locator(selector).first().waitFor();
    assert.equal(await page.locator("main .route-copy").count(),0);
    await page.locator("main img").evaluateAll(images=>Promise.all(images.map(img=>{img.loading="eager";return img.decode();})));
    if (path === "/") {
      const links = await page.locator(".store-item .item-link").evaluateAll(nodes => nodes.map(node => node.pathname));
      assert.equal(links.length, 55);
      assert.equal(new Set(links).size, 55);
      assert.equal(await page.locator(".store-item img").count(), 55);
      assert.deepEqual(await page.locator(".collection").evaluateAll(groups => groups.map(g => g.querySelectorAll(".store-item").length)), [4, 4, 17, 17, 8, 5]);
      for (const link of links) {
        const detail = await fetch(origin + "/api/v1" + link.replace(/^\/shop/, ""));
        assert.equal(detail.status, 200, link);
        assert.equal((await detail.json()).slug, link.split("/").pop());
      }
    }
    if (path.endsWith("/customise")) {
      await page.locator("#cust-photo").setInputFiles("apps/web/public/images/wedding-768.webp");
      await page.getByAltText("Your uploaded preview").evaluate(img=>img.decode());
      await page.locator("#cust-text").fill("Our wedding");
      await page.locator(".mockup-text-overlay").filter({hasText:"Our wedding"}).waitFor();
    }
    if (path==="/photography") assert.equal(await page.locator(".package-link").count(),12);
    for (const width of [360,390,430,768,1024,1366,1440,1600]) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
      await page.evaluate(async()=>{await document.fonts.ready; await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1).map(a=>a.finished.catch(()=>{})));});
      const portraits = await page.locator(".store-item .media-tile, .shop-card-image").evaluateAll(tiles=>tiles.filter(t=>t.offsetWidth && Math.abs(t.getBoundingClientRect().height-t.getBoundingClientRect().width*16/9)>1).length);
      assert.equal(portraits,0,path+" portrait ratio "+width);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth);
      assert.equal(overflow,0,path+" "+width);
      if ((width===390 || width===1440) && ["/about","/contact","/photography","/shop/products/portrait-frame/customise"].includes(path)) {
        await page.screenshot({path:"artifacts/customer-"+path.split("/").pop()+"-"+width+".png",fullPage:true});
      }
    }
    assert.deepEqual(errors,[]);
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
