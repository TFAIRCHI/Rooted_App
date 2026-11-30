import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const dir='docs/member-experience-v2/gates/G03/production/';
const origin='https://rooted-together.com';
const result={startedAtUtc:new Date().toISOString(),mode:'Clean anonymous public GET only; no authentication/session inspection, mutation, cloud access or media/provider GET',humanReview:'User reports sign-in, enable homepage, Save, exact preview review, Confirm review and Publish; verifier did not observe or impersonate this human action',screens:[],blockedMediaRequests:0};
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url());
  if(r.resourceType()==='media'||/\/(audio|video)(?:[/?]|$)|\.(mp3|mp4|m4a|ogg|wav|webm)(?:[?#]|$)/i.test(u.pathname)){result.blockedMediaRequests++;return route.abort();}
  if(r.method()!=='GET'||u.origin!==origin)return route.abort();
  return route.continue();
 });
 const page=await context.newPage();
 const get=path=>context.request.get(origin+path);
 const response=await get('/api/v1/public/churches/victory-bc/member-v2/homepage');
 assert.equal(response.status(),200);assert.match(response.headers()['cache-control'],/no-store/);
 const dto=await response.json();result.responseMetadata={observedAtUtc:new Date().toISOString(),status:response.status(),cacheControl:response.headers()['cache-control'],date:response.headers()['date']??null};
 assert.equal(dto.church.slug,'victory-bc');assert.equal(dto.church.timeZone,'America/New_York');assert.ok(dto.church.churchName);
 assert.equal(dto.homepage.publicationVersion,2);assert.equal(dto.homepage.availability.configurationVersion,2);assert.ok(dto.theme.revisionId.startsWith('94e99470'));result.deploymentContext='Parent GO after RELEASE verified rooted-api--cw-kjv-fix-1129 Healthy/latestReady/100%; frontend unchanged g03-homepage-r2-1128; packaging-only source bf8380a. Cloud/revision provenance is RELEASE evidence, not independently cloud-inspected by this verifier.';result.activationFailures=[];
 if(dto.homepage.published!==true)result.activationFailures.push('homepage.published is false');
 if(!(Number.isInteger(dto.homepage.publicationVersion)&&dto.homepage.publicationVersion>0))result.activationFailures.push('publicationVersion is zero');
 if(!dto.homepage.appearance)result.activationFailures.push('appearance is null');
 if(dto.homepage.availability.modules.homepage!==true)result.activationFailures.push('homepage module is false');
 for(const [key,value] of Object.entries(dto.homepage.availability.modules))if(key!=='homepage')assert.equal(value,false,key);
 for(const [key,value] of Object.entries(dto.homepage.availability.games))assert.equal(value,false,key);
 assert.doesNotMatch(JSON.stringify(dto),/"(?:authorId|reviewerId|publisherId|desiredBrand|baseBrand|bundleId|bundleHash|reviewId|email|capabilities|permissions)"/);
 const canonical=await get('/api/v1/public/churches/victory-bc/theme');assert.equal(canonical.status(),200);const theme=await canonical.json();
 assert.equal(dto.church.churchName,'Victory Baptist Church');assert.equal(dto.theme.revisionId,theme.revisionId);assert.deepEqual(dto.theme.tokens,theme.tokens);assert.equal(dto.theme.logoUrl,theme.logoUrl);assert.equal(dto.theme.mode,theme.mode);
 result.publicHomepage={status:response.status(),noStore:true,safeFields:true,...dto};
 result.canonicalIdentity={status:canonical.status(),canonicalPublicDtoName:'Victory Baptist Church',themeRevisionMatches:true,tokensMatch:true,logoUrlMatches:true,modeMatches:true};
 await writeFile(dir+'pilot-activation-r2-public-home.json',JSON.stringify(dto,null,2));
 const nav=await page.goto(origin+'/c/victory-bc');assert.equal(nav.status(),200);
 if(dto.homepage.appearance)await page.getByRole('heading',{level:1,name:dto.homepage.appearance.welcome.heading,exact:true}).waitFor();
 await page.locator('a[href*="/studies/"]').first().waitFor();
 result.page={status:nav.status(),title:await page.title()};assert.ok(result.page.title.includes(dto.church.churchName));
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);
  const measurement=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,headers:document.querySelectorAll('header').length,footers:document.querySelectorAll('footer').length,headerText:document.querySelector('header')?.innerText,footerText:document.querySelector('footer')?.innerText,logos:[...document.querySelectorAll('header img')].map(i=>({alt:i.alt,complete:i.complete,naturalWidth:i.naturalWidth})),links:[...document.querySelectorAll('a[href]')].map(a=>({text:a.innerText,href:a.getAttribute('href')}))}));
  assert.equal(measurement.scrollWidth,width);assert.equal(measurement.headers,1);assert.equal(measurement.footers,1);assert.ok(measurement.footerText.includes(dto.church.churchName));
  assert.ok(measurement.headerText.includes(dto.church.churchName)||measurement.logos.some(i=>i.alt.includes(dto.church.churchName)));
  if(dto.theme.logoUrl)assert.ok(measurement.logos.some(i=>i.complete&&i.naturalWidth>0));
  assert.ok(!measurement.links.some(l=>/\/(games|rankings|groups|growth|insights|journeys|community|member-ai)(?:[/?]|$)/.test(l.href)));
  const path=dir+`pilot-activation-r2-home-${width}.png`;await page.screenshot({path,fullPage:true});result.screens.push({...measurement,path});
 }
 const links=[...new Set(result.screens[0].links.map(l=>l.href).filter(h=>/^\/c\/victory-bc\/studies\/[a-z0-9-]+$/i.test(h)))];assert.ok(links.length>0);
 result.studyLinks=[];
 for(const path of links.slice(0,1)){const r=await get(path);assert.equal(r.status(),200);const html=await r.text();result.studyLinks.push({path,status:r.status(),audioSourcePresent:/<audio[^>]*src=/.test(html),preloadNone:/<audio[^>]*preload="none"/.test(html)});}
 assert.ok(result.studyLinks[0].audioSourcePresent&&result.studyLinks[0].preloadNone);
 result.visualInspection='Pending direct view_image';result.audio='SSR audio source and preload=none checked; playback and media/provider GET NOT RUN';
 result.status=result.activationFailures.length?'FAIL':'PASS';
}catch(error){result.status='FAIL';result.error=String(error);process.exitCode=1;}finally{result.endedAtUtc=new Date().toISOString();await writeFile(dir+'pilot-activation-r2-results.json',JSON.stringify(result,null,2));await browser.close();console.log(JSON.stringify({status:result.status,error:result.error,publicationVersion:result.publicHomepage?.homepage.publicationVersion,screenCount:result.screens.length,studyCount:result.studyLinks?.length,blockedMediaRequests:result.blockedMediaRequests}));}
