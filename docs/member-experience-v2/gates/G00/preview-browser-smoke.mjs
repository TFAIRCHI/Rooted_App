import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const fixture={version:'g00-preview-1',title:'Development Preview Center',gate:'G00',summary:'Isolated browser fixture — no production data.',safeguards:['Fixture-only; no live records'],findings:['Backend gate required'],next:'Production owner sign-in pending',designStatus:'No designs approved',deploymentState:'Fixture rendering check',verifiedImplementationPercent:0,deployedCompletionPercent:0};
const server=createServer((req,res)=>{const permitted=req.headers.cookie?.includes('gather_session=local-browser-fixture');res.writeHead(permitted?200:401,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(permitted?fixture:{code:'unauthenticated'}));});
server.listen(4711,'127.0.0.1');await once(server,'listening');
const next=spawn(process.execPath,['node_modules/next/dist/bin/next','start','frontend','--hostname','127.0.0.1','--port','3311'],{env:{...process.env,BACKEND_URL:'http://127.0.0.1:4711'},stdio:'ignore'});
let browser;
try{
 for(let i=0;i<30;i++){try{const r=await fetch('http://127.0.0.1:3311/admin/design-preview');if(r.ok)break;}catch{}await delay(500);}
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const ctx=await browser.newContext();const page=await ctx.newPage();
 await page.goto('http://127.0.0.1:3311/admin/design-preview');await page.getByRole('heading',{name:'Protected development workspace'}).waitFor();assert.match(await page.textContent('main'),/Protected development workspace/);assert.doesNotMatch(await page.textContent('main'),/Backend gate required/);
 await ctx.addCookies([{name:'gather_session',value:'local-browser-fixture',url:'http://127.0.0.1:3311'}]);
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){await page.setViewportSize(viewport);const response=await page.goto('http://127.0.0.1:3311/admin/design-preview');await page.getByRole('heading',{name:'Development Preview Center'}).waitFor();assert.match(await page.textContent('main'),/Development Preview Center/);assert.match(response.headers()['cache-control'],/no-store/);assert.match(response.headers()['x-robots-tag'],/noindex/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);await page.screenshot({path:`docs/member-experience-v2/gates/G00/preview-fixture-${viewport.width}.png`,fullPage:true});}
 await ctx.clearCookies();await page.reload();await page.getByRole('heading',{name:'Protected development workspace'}).waitFor();assert.doesNotMatch(await page.textContent('main'),/Backend gate required/);console.log('PASS browser page gating, cookie forwarding, no-store/noindex, 1440px and 390px no-overflow, logout isolation. Synthetic UI fixture only; not owner production access.');
}finally{await browser?.close();next.kill();await new Promise(resolve=>server.close(resolve));}


