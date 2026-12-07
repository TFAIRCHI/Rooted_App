import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const out='docs/member-experience-v2/gates/G01/mobile-review'; await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const c=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await c.addCookies([{name:'gather_session',value:'g01-local-qa',url:'http://127.0.0.1:3312'}]);const p=await c.newPage();
await p.goto('http://127.0.0.1:3312/admin/design-preview');await p.getByRole('navigation',{name:'Design gallery sections'}).getByRole('button',{name:'Bible Games',exact:true}).click();await p.getByRole('button',{name:'Mobile',exact:true}).click();
const results=[];
for(const [name,start] of [['Complete the Verse','Begin reflection'],['Bible Knowledge','Begin the study'],['Scripture Match','Start 4-pair'],['Biblical Timeline','Begin timeline'],['Word Search','Start puzzle'],['Memory Cards','Start recall assessment']]){
 await p.getByRole('button',{name,exact:true}).last().click();await p.getByRole('button',{name:new RegExp(start)}).click();
 const stage=p.locator('#preview-stage');await stage.screenshot({path:`${out}/after-${results.length+1}.png`});
 results.push({name,layout:await stage.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,grids:[...el.querySelectorAll('*')].filter(x=>getComputedStyle(x).display==='grid').map(x=>({class:x.className,width:x.clientWidth,columns:getComputedStyle(x).gridTemplateColumns})).slice(-8)}))});
}
await writeFile(`${out}/after-layout.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));await browser.close();
