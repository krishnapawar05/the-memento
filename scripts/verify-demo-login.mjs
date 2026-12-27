import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { AxeBuilder } from "@axe-core/playwright";
const browser = await chromium.launch({channel:"chrome"});
try {
  for(const [role,route,code] of [["Customer","/account","CUSTOMER"],["Admin","/admin","ADMIN"],["Super Admin","/super-admin","SUPER_ADMIN"]]){
    const context = await browser.newContext({baseURL:"http://127.0.0.1:5173"});
    const page = await context.newPage();
    page.setDefaultTimeout(8500);
    await page.goto("/login");
    await page.locator(".demo-roles").waitFor();
    if(role==="Customer"){
      for(const path of ["/login","/account"]){
        await page.goto(path);
        await page.locator(".demo-roles").waitFor();
        for(const width of [360,390,430,768,1024,1366,1440,1600]){
          await page.setViewportSize({width,height:900});
          await page.waitForTimeout(120);
          if(path==="/login" && [390,1440].includes(width)){
            await sharp(await page.screenshot()).resize(Math.min(750,width)).toFile("artifacts/look-demo"+width+".jpg");
            const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa"]).analyze();
            assert.deepEqual(results.violations.map(v=>v.id),[]);
          }
          await page.locator(".demo-access summary").click();
          assert.equal(await page.locator(".demo-access code").count(),4);
          assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth-globalThis.innerWidth),0);
          await page.locator(".demo-access summary").click();
        }
        console.log(path,"8 widths passed");
      }
    }
    const login = page.waitForResponse(r=>r.url().endsWith("/login") && r.request().method()==="POST");
    await page.locator(".demo-roles").getByRole("button",{name:role,exact:true}).click();
    assert.equal((await login).status(),200);
    await page.waitForURL("**"+route);
    const session=await (await context.request.get("/api/v1/auth/session")).json();
    assert.deepEqual(session.user.roles,[code]);
    assert.equal(session.portal,role.toLowerCase().replace(" ","-"));
    console.log(role,"passed");
    await context.close();
  }
} finally {await browser.close();}

