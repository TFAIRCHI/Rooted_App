import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('church landing and study reader reflow at narrow widths and enlarged text',async({page})=>{
  test.setTimeout(180_000);
  for(const path of ['/c/grace']){
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(size=>{document.documentElement.style.fontSize=`${size}px`;},fontSize);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{message:`${path}: ${width}px viewport, ${fontSize}px text`}).toBeLessThanOrEqual(1);
      const clipped=await page.locator('.hero-copy h1,.featured-main h3,.study-title-row h1,.reading-copy,.scripture-card blockquote,.questions-card li p').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className));
      expect(clipped,`${path}: clipped text at ${width}/${fontSize}`).toEqual([]);
    }
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:`frontend/test-results/${path.includes('/studies/')?'reader':'church'}-large-text.png`,fullPage:true});
  }
});

test('published study and populated church landing remain readable with enlarged text',async({page,browser})=>{
  const church='10000000-0000-4000-8000-000000000001';
  await expect.poll(async()=>(await page.request.get('/api/v1/auth/options')).status()).toBe(200);
  await page.goto('/api/v1/auth/login?persona=contributor');await page.waitForURL(url=>!url.pathname.startsWith('/api/'));
  const session=await(await page.request.get('/api/v1/auth/session')).json();
  const workspace=await(await page.request.get(`/api/v1/churches/${church}/workspace`)).json();
  const slot=workspace.slots.find((item:{localDate:string})=>item.localDate==='2026-10-21');
  const plan=await(await page.request.get(`/api/v1/churches/${church}/plans/${slot.planId}`)).json();
  const post=async(path:string,body:unknown,etag:string)=>{
    const response=await page.request.post(`/api/v1/churches/${church}${path}`,{headers:{'x-csrf-token':session.csrfToken,'idempotency-key':randomUUID(),'if-match':etag},data:body});
    expect(response.ok(),await response.text()).toBe(true);return response.json();
  };
  let content=await post(`/plans/${plan.id}/content`,{mode:'manual'},plan.etag);
  content=await post(`/content/${content.id}/revisions`,{baseRevisionId:content.headRevisionId,payload:{schemaVersion:1,title:'Compassion and restoration: finding a welcoming home in the Father’s gracious love',body:'The father welcomed his returning son.\n\nRepentance and restoration invite us to reflect on compassionate forgiveness.',reflection:'Reflect on the Father’s compassionate welcome and the invitation to return home.',discussionQuestion:'How can we welcome others with compassion?',application:'Offer a gracious welcome this week.',references:['Luke 15:11-32'],outboundPreview:'A reflection on compassion and restoration.'}},content.etag);
  content=await post(`/content/${content.id}/submit`,{revisionId:content.headRevisionId,approverId:'admin',note:'Disposable responsive-reader fixture.'},content.etag);
  const reviewerContext=await browser.newContext();const reviewer=await reviewerContext.newPage();
  await reviewer.goto('/api/v1/auth/login?persona=admin');await reviewer.waitForURL(url=>!url.pathname.startsWith('/api/'));
  const adminSession=await(await reviewer.request.get('/api/v1/auth/session')).json();
  const decision=await reviewer.request.post(`/api/v1/churches/${church}/content/${content.id}/decisions`,{headers:{'x-csrf-token':adminSession.csrfToken,'idempotency-key':randomUUID(),'if-match':content.etag},data:{revisionId:content.headRevisionId,expectedHash:content.head.hash,decision:'approve',reason:'Reviewed local layout fixture.'}});
  expect(decision.ok(),await decision.text()).toBe(true);content=await decision.json();expect(content.livePublicationId).toBeTruthy();
  const enabled=await reviewer.request.post(`/api/v1/churches/${church}/public-access`,{headers:{'x-csrf-token':adminSession.csrfToken,'idempotency-key':randomUUID()},data:{action:'enable_read',evidence:'Disposable local responsive-reader fixture reviewed for public reading.'}});
  expect(enabled.ok(),await enabled.text()).toBe(true);
  for(const path of ['/c/grace',`/c/grace/studies/${content.livePublicationId}`]){
    await page.goto(path);await expect(page.locator('main h1')).toBeVisible();
    for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
      await page.setViewportSize({width,height:900});await page.evaluate(size=>{document.documentElement.style.fontSize=`${size}px`;},fontSize);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{message:`Published ${path} at ${width}/${fontSize}`}).toBeLessThanOrEqual(1);
      expect(await page.locator('.featured-main h3,.reading-copy,.study-title-row h1').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className))).toEqual([]);
    }
    await page.setViewportSize({width:390,height:844});await page.screenshot({path:`frontend/test-results/${path.includes('/studies/')?'published-reader':'populated-church'}-large-text.png`,fullPage:true});
  }
  await reviewerContext.close();
});

test('phone and reading previews render the same reader and update from draft edits',async({page})=>{
  test.setTimeout(60_000);
  const church='10000000-0000-4000-8000-000000000001';
  await page.setViewportSize({width:1440,height:1000});
  await expect.poll(async()=>(await page.request.get('/api/v1/auth/options')).status()).toBe(200);
  await page.goto('/api/v1/auth/login?persona=contributor');
  await page.waitForURL(url=>!url.pathname.startsWith('/api/'));
  const workspace=await (await page.request.get(`/api/v1/churches/${church}/workspace`)).json();
  const slot=workspace.slots.find((item:{localDate:string})=>item.localDate==='2026-10-19');
  await page.goto(`/studies?church=${church}&slot=${slot.id}&month=2026-10`);
  await expect(page.getByRole('region',{name:'Selected study workspace',exact:true})).toBeVisible();
  const create=page.getByRole('button',{name:'Create study draft',exact:true});
  if(await create.isVisible())await create.click();
  await page.getByRole('button',{name:'Study settings',exact:true}).click();
  await page.getByText('Full content editor & message preview',{exact:true}).click();
  await page.getByTestId('content-title').fill('A shared reader preview');
  await page.getByTestId('content-body').fill('This draft appears in the same reading layout as the published study.');
  const phone=page.frameLocator('.iphone-reader iframe');
  await expect(phone.locator('.study-title-row h1')).toHaveText('A shared reader preview');
  await expect(phone.locator('.study-article')).toContainText('This draft appears in the same reading layout');
  await page.getByRole('button',{name:'Preview reading',exact:true}).click();
  const full=page.frameLocator('[aria-label="Published reader draft preview"] iframe');
  await expect(full.locator('.study-title-row h1')).toHaveText('A shared reader preview');
  for(const frame of [phone,full]){
    await expect(frame.locator('.scripture-card')).toBeVisible();
    await expect(frame.locator('.questions-card')).toBeAttached();
    expect(await frame.locator('.study-community').count()).toBe(0);
  }
  await page.getByTestId('content-title').fill('Updated without saving');
  await expect(phone.locator('h1')).toHaveText('Updated without saving');
  await expect(full.locator('h1')).toHaveText('Updated without saving');
  await page.locator('.iphone-frame').screenshot({path:'frontend/test-results/reader-phone-preview.png'});
  await page.locator('[aria-label="Published reader draft preview"]').screenshot({path:'frontend/test-results/reader-full-preview.png'});
  for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
    await page.setViewportSize({width,height:1000});
    await full.locator('html').evaluate((element,size)=>{element.style.fontSize=`${size}px`;},fontSize);
    const overflow=await full.locator('body').evaluate(body=>Array.from(body.querySelectorAll('*')).filter(element=>element.getBoundingClientRect().right>body.ownerDocument.documentElement.clientWidth+1).map(element=>({tag:element.tagName,cls:element.className,right:element.getBoundingClientRect().right})).slice(-12));
    await expect.poll(()=>full.locator('html').evaluate(element=>element.scrollWidth-element.clientWidth),{message:`Reader preview at ${width}px/${fontSize}px text: ${JSON.stringify(overflow)}`}).toBeLessThanOrEqual(1);
    const clipped=await full.locator('.study-title-row h1,.reading-copy,.scripture-card blockquote').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className));
    expect(clipped).toEqual([]);
  }
});
