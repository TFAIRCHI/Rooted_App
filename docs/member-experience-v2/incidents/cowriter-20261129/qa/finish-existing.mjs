// Focused fixture repair 2: correct heading, read existing saved run only.
import {chromium,expect} from '@playwright/test';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const out=fileURLToPath(new URL('./',import.meta.url));
const prior=JSON.parse(readFileSync(out+'attempt2-anna-result.json','utf8'));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({baseURL:prior.origin,viewport:{width:1440,height:1050}});const page=await context.newPage();
const church='10000000-0000-4000-8000-000000000001',prefix=`/api/v1/churches/${church}`;
const result={started:new Date().toISOString(),repair:'fixture2 wrong expected heading; resume saved workflow without regeneration',prior:'attempt2-anna-result.json',workflowPosts:[],pageErrors:[]};
page.on('response',r=>{if(r.url().includes('/study-workflows')&&r.request().method()==='POST')result.workflowPosts.push(r.status());});page.on('pageerror',e=>result.pageErrors.push(e.message));
try{
 await page.goto('/sign-in?returnTo='+encodeURIComponent(`/studies?church=${church}`));await page.getByText('Local demo username and password',{exact:true}).click();await page.getByLabel('Username or email').fill('anna.contributor');await page.getByLabel('Password',{exact:true}).fill('RootedDemo!2026A');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(/\/studies\?/);
 await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).click();const panel=page.getByRole('dialog',{name:'Study Co-Writer',exact:true});await panel.getByRole('button',{name:'Co-writer menu',exact:true}).click();await panel.getByLabel('Previous planning conversations').selectOption(prior.initial.id);
 await expect(panel.getByRole('heading',{name:'All study days saved',exact:true})).toBeVisible({timeout:15000});await expect(panel.getByRole('alert')).toHaveCount(0);
 await page.reload();if(await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).isVisible())await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).click();await expect(panel.getByRole('heading',{name:'All study days saved',exact:true})).toBeVisible();
 const run=await(await page.request.get(prefix+'/study-workflows/'+prior.initial.id)).json();assert.equal(run.state,'drafts_saved');assert.equal(run.mapping.length,3);assert.equal(run.plan.days.length,3);result.finalState=run.state;result.mappingCount=run.mapping.length;
 result.drafts=[];for(const day of run.mapping){const c=await(await page.request.get(prefix+'/content/'+day.contentId)).json();assert.equal(c.status,'draft');assert.equal(c.approvalId,null);assert.equal(c.livePublicationId,null);result.drafts.push({date:day.date,status:c.status,approvalId:c.approvalId,livePublicationId:c.livePublicationId});}
 await page.screenshot({path:out+'02-three-private-drafts.png',fullPage:true});assert.deepEqual(result.workflowPosts,[]);assert.deepEqual(result.pageErrors,[]);result.result='PASS';
}catch(e){result.result='FAIL';result.failure=e.stack;process.exitCode=1;}finally{result.finished=new Date().toISOString();writeFileSync(out+'finish-existing-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));await browser.close();}
