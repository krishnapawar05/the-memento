import {chromium} from "playwright-core";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome"});
try{
 const page=await browser.newPage({baseURL:process.env.DESIGN_URL||"http://127.0.0.1:5173",reducedMotion:"reduce"});
 page.on("pageerror",e=>console.log(e.message));
 page.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,260))});
 page.setDefaultTimeout(25000);
 const button=name=>page.getByRole("button",{name,exact:true});
 const upload=await sharp("apps/web/public/images/wedding-768.webp").resize(224,280).png().toBuffer();
 const groups=(await (await page.request.get("/api/v1/storefront")).json()).groups;
 for(const group of [...groups.slice(8),...groups.slice(0,8)]){
   const product=group.products.find(p=>p.customisable);
   if(!product)continue;
   const path="/shop/products/"+product.slug;
   await page.goto(path+"/customise",{waitUntil:"domcontentloaded"});
   await page.setInputFiles("#cust-photo",{name:"test.png",mimeType:"image/png",buffer:upload});
   await page.fill("#cust-text","Our wedding");
   await button("Enhance").click();
   await page.waitForFunction(()=>globalThis.document.querySelector(".design-model")?.width>300);
   if(group===groups[0]){
     await button("AI upscale 2×").click();
     await button("Undo AI upscale").waitFor({timeout:90000});
     const download=page.waitForEvent("download");
     await button("Download artwork").click();
     await (await download).saveAs("artifacts/upscaled.png");
     const meta=await sharp(await (await download).path()).metadata();
     assert.deepEqual([meta.width,meta.height],[448,560]);
     console.log("AI export passed");
     await button("Rotate 90°").click();
     await button("Print layout").click();
     await button("360° view").click();
     await button("Back").click();
     await button("Front").click();
   }
   for(const width of [360,390,430,768,1024,1366,1440,1600]){
     await page.setViewportSize({width,height:860});
     await page.waitForTimeout(160);

     if(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth>globalThis.innerWidth))console.log(group.slug,width,await page.evaluate(()=>Array.from(globalThis.document.querySelectorAll("main *")).filter(n=>n.getBoundingClientRect().right>globalThis.innerWidth+1).slice(0,8).map(n=>n.className)));
     assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth-globalThis.innerWidth),0,group.slug+" "+width);
     if([390,1440].includes(width) && ["photo-frames","photo-mugs","photo-cushions"].includes(group.slug)){
       await sharp(await page.locator('.design-view').screenshot()).resize(Math.min(760,width)).toFile("artifacts/design-"+group.slug+width+".jpg");
     }
   }
   await page.goto(path,{waitUntil:"domcontentloaded"});
   await button("Explore in 360°").click();
   await page.waitForFunction(()=>globalThis.document.querySelector(".design-model")?.width>300);
   for(const width of [360,390,430,768,1024,1366,1440,1600]){
     await page.setViewportSize({width,height:860});
     await page.waitForTimeout(160);
     assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth-globalThis.innerWidth),0,group.slug+" product "+width);
   }
   console.log(group.slug,"passed");
 }
}finally{await browser.close();}
