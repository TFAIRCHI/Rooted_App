import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
const out='docs/member-experience-v2/gates/G01/evidence';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.addCookies([{name:'gather_session',value:'g01-local-qa',url:'http://127.0.0.1:3312'}]);
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const results=[];
const tab=name=>page.getByRole('navigation',{name:'Design gallery sections'}).getByRole('button',{name,exact:true});
async function capture(name){await page.screenshot({path:`${out}/${name}.png`,fullPage:true});}
try{
 await page.goto('http://127.0.0.1:3312/admin/design-preview');await page.getByRole('heading',{name:'A church-first experience, thoughtfully connected.'}).waitFor();
 for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[320,844],[1920,1080]]){await page.setViewportSize({width,height});await capture(`home-${width}`);const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));results.push({check:`home-${width}-overflow`,...overflow});assert.ok(overflow.scroll<=overflow.width,JSON.stringify(overflow));}
 await page.setViewportSize({width:1440,height:900});await page.getByLabel('Church',{exact:true}).selectOption('synthetic');await capture('home-synthetic-1440');await page.setViewportSize({width:390,height:844});await capture('home-synthetic-390');await page.setViewportSize({width:1440,height:900});await page.getByLabel('Church',{exact:true}).selectOption('victory');
 for(const name of ['Studies','Profile & ranks','Church admin','My Growth','Community','Study helper','Progress']){await tab(name).click();await capture(name.toLowerCase().replaceAll(/[^a-z]+/g,'-'));}
 await tab('Bible Games').click();
 for(const [i,name] of ['Complete the Verse','Bible Knowledge','Scripture Match','Biblical Timeline','Word Search','Memory Cards'].entries()){await page.getByRole('button',{name,exact:true}).last().click();await capture(`game-${i+1}-intro`);}
 assert.deepEqual(errors,[]);await writeFile(`${out}/initial-results.json`,JSON.stringify({results,pageErrors:errors},null,2));console.log(JSON.stringify({homeViewports:results.length,domainCaptures:7,gameIntros:6,pageErrors:errors}));
}finally{await browser.close();}
