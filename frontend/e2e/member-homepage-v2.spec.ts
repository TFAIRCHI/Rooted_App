import {test,expect,type BrowserContext} from '@playwright/test';
import {randomUUID} from 'node:crypto';
const church='10000000-0000-4000-8000-000000000001';
async function login(context:BrowserContext,persona:'contributor'|'admin'){const p=await context.newPage();await p.goto(`/api/v1/auth/login?persona=${persona}`);await p.waitForURL(url=>!url.pathname.startsWith('/api/'));await p.close();const r=await context.request.get('/api/v1/auth/session');expect(r.status()).toBe(200);return r.json();}
async function command(c:BrowserContext,method:'POST'|'PUT',path:string,body:unknown,etag?:string){const session=await(await c.request.get('/api/v1/auth/session')).json();const r=await c.request.fetch('/api/v1'+path,{method,headers:{'x-csrf-token':session.csrfToken,'idempotency-key':randomUUID(),...(etag?{'if-match':etag}:{})},data:body});expect(r.ok(),await r.text()).toBe(true);return r.json();}
test('G03 real builder review/publish/restore, canonical guest reading and responsive member identity',async({page,browser,context})=>{
 test.setTimeout(240000);page.setDefaultTimeout(15000);
 const author=await browser.newContext();await login(author,'contributor');
 const workspace=await(await author.request.get(`/api/v1/churches/${church}/workspace`)).json();const slot=workspace.slots.find((s:{localDate:string})=>s.localDate==='2026-10-21');
 const plan=await(await author.request.get(`/api/v1/churches/${church}/plans/${slot.planId}`)).json();
 let content=await command(author,'POST',`/churches/${church}/plans/${plan.id}/content`,{mode:'manual'},plan.etag);
 content=await command(author,'POST',`/churches/${church}/content/${content.id}/revisions`,{baseRevisionId:content.headRevisionId,payload:{schemaVersion:1,title:'A welcoming home for the Word',body:'Read the passage and consider a gracious welcome.',reflection:'Notice the welcome in this passage.',discussionQuestion:'How can we welcome a neighbour?',application:'Offer a gracious welcome.',references:['Luke 15:11-32'],outboundPreview:'Synthetic G03 browser fixture only.'}},content.etag);
 content=await command(author,'POST',`/churches/${church}/content/${content.id}/submit`,{revisionId:content.headRevisionId,approverId:'admin',note:'Fictional local G03 fixture.'},content.etag);
 await login(context,'admin');
 content=await command(context,'POST',`/churches/${church}/content/${content.id}/decisions`,{revisionId:content.headRevisionId,expectedHash:content.head.hash,decision:'approve',reason:'Synthetic automated test review; no production content.'},content.etag);
 await command(context,'POST',`/churches/${church}/public-access`,{action:'enable_read',evidence:'Local synthetic G03 reader fixture only.'});
 await page.goto(`/settings/homepage?church=${church}`);
 await expect(page.getByRole('heading',{name:'Your church, clearly named.'})).toBeVisible();
 const tab=(name:string)=>page.getByRole('navigation',{name:'Homepage tasks'}).getByRole('button',{name,exact:true});
 await page.getByLabel('Church name',{exact:true}).fill('Reviewed Grace Church');
 await tab('Colors').click();await page.getByLabel('Primary color',{exact:true}).fill('#183c31');await page.getByText('More colors',{exact:true}).click();await page.getByLabel('Color group').selectOption('Details');await page.getByLabel('Focus outline',{exact:true}).fill('#865900');
 await tab('Welcome').click();await page.getByLabel('Welcome message').fill('A shared place for the published Word.');
 await tab('Sections').click();await page.getByLabel('Enable the published homepage',{exact:true}).check();await page.getByLabel('Enable enhanced study reading and listening',{exact:true}).check();await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await expect(page.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();
 const before=await(await page.request.get('/api/v1/public/churches/grace/member-v2/homepage')).json();expect(before.homepage.published).toBe(false);expect(before.church.churchName).not.toBe('Reviewed Grace Church');
 await tab('Preview').click();await page.getByRole('button',{name:'Load saved preview',exact:true}).click();await expect(page.getByText('A shared place for the published Word.',{exact:true})).toBeVisible();
 await page.screenshot({path:'docs/member-experience-v2/gates/G03/evidence/builder-mobile-preview.png',fullPage:true});
 await page.getByLabel('I reviewed this saved homepage, its identity, colors, and published study links.').check();await page.getByRole('button',{name:'Confirm review of saved version',exact:true}).click();await expect(page.getByRole('button',{name:'Publish reviewed homepage',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Publish reviewed homepage',exact:true}).click();
 await expect.poll(async()=>{const x=await(await page.request.get('/api/v1/public/churches/grace/member-v2/homepage')).json();return x.homepage.published;}).toBe(true);
 const guest=await browser.newContext();const member=await guest.newPage();const audioRequests:string[]=[];member.on('request',r=>{if(/\/audio(?:\?|$)/.test(r.url()))audioRequests.push(r.url());});
 await member.goto('/c/grace');await expect(member.getByRole('heading',{name:'A faithful next step, every day.'})).toBeVisible();await expect(member.getByRole('link',{name:/Reviewed Grace Church/})).toBeVisible();await expect(member).toHaveTitle('Reviewed Grace Church · Studies');await expect(member.getByRole('link',{name:'Bible Games',exact:true})).toHaveCount(0);
 for(const width of [1440,768,390,320]){await member.setViewportSize({width,height:900});expect(await member.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`overflow at${width}`).toBeLessThanOrEqual(1);await member.screenshot({path:`docs/member-experience-v2/gates/G03/evidence/home-${width}.png`,fullPage:true});}
 await member.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await member.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);await member.evaluate(()=>document.documentElement.style.fontSize='');
 await member.getByRole('link',{name:'Read this study',exact:true}).click();await expect(member.getByRole('heading',{name:'A welcoming home for the Word',exact:true})).toBeVisible();await expect(member.getByRole('button',{name:'Play audio',exact:true})).toBeVisible();await expect(member.getByLabel('Study narration')).not.toHaveAttribute('src');expect(audioRequests).toEqual([]);
 const scripturePanel=member.getByRole('complementary',{name:'Scripture',exact:true});
 const listening=member.locator('.study-listening summary');
 await expect(member.locator('.study-church-name')).toHaveText('Reviewed Grace Church');
 await expect(scripturePanel.getByRole('group',{name:'Scripture references'})).toBeVisible();
 await expect(member.locator('.study-navigation')).toHaveCount(0);
 await expect(member.getByRole('button',{name:'Save my place'})).toHaveCount(0);
 await expect(member.locator('.study-sharing')).toHaveCount(0);
 for (const width of [1440,390,320]) {
   await member.setViewportSize({width,height:900});
   await expect(scripturePanel).toHaveCSS('position',width>=992?'sticky':'static');
   const [panel,article]=await Promise.all([scripturePanel.boundingBox(),member.locator('.study-article').boundingBox()]);
   if(width>=992){expect(panel!.x).toBeGreaterThanOrEqual(article!.x+article!.width);}
   else{expect(panel!.y).toBeLessThan(article!.y);}
   await expect(member.locator('.study-site-rail')).toBeVisible({visible:width>768});
   const churchMenu=member.getByLabel('Church menu',{exact:true});
   const mobileMark=member.locator('.study-masthead-mark');
   await expect(churchMenu).toBeVisible({visible:width<=768});
   await expect(mobileMark).toBeVisible({visible:width<=768});
   const masthead=member.locator('.study-masthead');
   await expect(masthead).toHaveCSS('position',width<=768?'sticky':'static');
   if(width<=768){
     await member.evaluate(()=>window.scrollTo({top:300,behavior:'instant'}));
     await expect.poll(()=>member.evaluate(()=>window.scrollY)).toBeGreaterThan(0);
     await expect.poll(async()=>Math.round((await masthead.boundingBox())!.y)).toBe(0);
     const [menu,name,logo]=await Promise.all([churchMenu.boundingBox(),member.locator('.study-church-name').boundingBox(),mobileMark.boundingBox()]);
     expect(menu!.x+menu!.width).toBeLessThanOrEqual(name!.x);
     expect(name!.x+name!.width).toBeLessThanOrEqual(logo!.x);
     await churchMenu.click();
     await expect(member.getByRole('navigation',{name:'Church navigation'}).getByRole('link',{name:'Studies'})).toBeVisible();
     await churchMenu.click();
     await member.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   }
   await listening.click();
   await expect(member.getByRole('button',{name:'Play audio',exact:true})).toBeHidden();
   await listening.click();
   await expect(member.getByRole('button',{name:'Play audio',exact:true})).toBeVisible();
   expect(await member.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }

 const priorBundle=(await(await page.request.get(`/api/v1/churches/${church}/member-v2/homepage`)).json()).bundleId;
 await tab('History').click();await expect(page.getByRole('button',{name:'Restore as new draft',exact:true})).toBeVisible();await page.getByRole('button',{name:'Restore as new draft',exact:true}).click();await page.getByRole('button',{name:'Load saved preview',exact:true}).click();await expect(page.getByRole('button',{name:'Publish reviewed homepage',exact:true})).toBeDisabled();const after=await(await page.request.get(`/api/v1/churches/${church}/member-v2/homepage`)).json();expect(after.publicationVersion).toBe(1);expect(after.bundleId).not.toBe(priorBundle);
 await tab('Layout').click();await page.getByLabel('Homepage template').selectOption('quiet');await page.getByLabel('Heading typeface').selectOption('sansSerif');await page.getByRole('button',{name:'Save draft',exact:true}).click();await expect(page.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();
 await tab('Preview').click();await page.getByRole('button',{name:'Load saved preview',exact:true}).click();await page.getByLabel('I reviewed this saved homepage, its identity, colors, and published study links.').check();await page.getByRole('button',{name:'Confirm review of saved version',exact:true}).click();await page.getByRole('button',{name:'Publish reviewed homepage',exact:true}).click();await expect.poll(async()=>(await(await page.request.get(`/api/v1/churches/${church}/member-v2/homepage`)).json()).publicationVersion).toBe(2);
 await member.goto('/c/grace');await member.setViewportSize({width:390,height:900});await member.screenshot({path:'docs/member-experience-v2/gates/G03/evidence/home-quiet-390.png',fullPage:true});
 // A genuine contributor can edit/preview but cannot approve, publish or restore.
 const cp=await author.newPage();await cp.goto(`/settings/homepage?church=${church}`);await cp.getByRole('button',{name:'Start new draft',exact:true}).click();await cp.getByRole('navigation',{name:'Homepage tasks'}).getByRole('button',{name:'Welcome',exact:true}).click();await cp.getByLabel('Welcome message').fill('Contributor-proposed welcome for administrator review.');await cp.getByRole('button',{name:'Save draft',exact:true}).click();await expect(cp.getByRole('button',{name:'Save draft',exact:true})).toBeDisabled();await cp.getByRole('navigation',{name:'Homepage tasks'}).getByRole('button',{name:'Preview',exact:true}).click();await cp.getByRole('button',{name:'Load saved preview',exact:true}).click();await expect(cp.getByRole('button',{name:'Publish reviewed homepage',exact:true})).toHaveCount(0);await expect(cp.getByRole('button',{name:'Request administrator approval',exact:true})).toBeVisible();await cp.getByRole('button',{name:'Request administrator approval',exact:true}).click();await expect(cp.getByText('Approval request recorded for this saved version. A church administrator must review and publish it.',{exact:true})).toBeVisible();
 const foreign=await guest.request.get('/api/v1/public/churches/riverside/member-v2/homepage');expect(foreign.status()).toBe(404);
 await author.close();await guest.close();
});
