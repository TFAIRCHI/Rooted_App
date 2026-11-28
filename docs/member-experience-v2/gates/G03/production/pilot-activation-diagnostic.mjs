import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
const dir='docs/member-experience-v2/gates/G03/production/',origin='https://rooted-together.com';
const result=JSON.parse(await readFile(dir+'pilot-activation-results.json','utf8'));
result.diagnosticStartedAtUtc=new Date().toISOString();result.diagnostic='Finish current fallback page capture after activation failure; no new publication verification attempt';result.pageFindings=[];
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.resourceType()==='media'||/\/(audio|video)(?:[/?]|$)|\.(mp3|mp4|m4a|ogg|wav|webm)(?:[?#]|$)/i.test(u.pathname)){result.blockedMediaRequests++;return route.abort();}return r.method()==='GET'&&u.origin===origin?route.continue():route.abort();});
 const page=await context.newPage();const nav=await page.goto(origin+'/c/victory-bc');await page.locator('a[href*="/studies/"]').first().waitFor();
 result.page={status:nav.status(),title:await page.title()};
 for(const width of [1440,390,320]){await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);const m=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,headers:document.querySelectorAll('header').length,footers:document.querySelectorAll('footer').length,headerText:document.querySelector('header')?.innerText,footerText:document.querySelector('footer')?.innerText,headings:[...document.querySelectorAll('h1,h2')].map(e=>e.innerText),logos:[...document.querySelectorAll('header img')].map(i=>({alt:i.alt,complete:i.complete,naturalWidth:i.naturalWidth})),links:[...document.querySelectorAll('a[href]')].map(a=>({text:a.innerText,href:a.getAttribute('href')}))}));const path=dir+`pilot-activation-home-${width}.png`;await page.screenshot({path,fullPage:true});result.screens.push({...m,path});}
 const links=[...new Set(result.screens[0].links.map(l=>l.href).filter(h=>/^\/c\/victory-bc\/studies\/[a-z0-9-]+$/i.test(h)))];result.studyLinks=[];
 for(const path of links){const r=await context.request.get(origin+path);const html=await r.text();result.studyLinks.push({path,status:r.status(),audioSourcePresent:/<audio[^>]*src=/.test(html),preloadNone:/<audio[^>]*preload="none"/.test(html)});}
 result.audio='SSR only; no playback or media/provider GET';result.visualInspection='Pending direct view_image';
}finally{result.diagnosticEndedAtUtc=new Date().toISOString();await writeFile(dir+'pilot-activation-results.json',JSON.stringify(result,null,2));await browser.close();console.log(JSON.stringify({status:result.status,screens:result.screens.length,studyLinks:result.studyLinks}));}
