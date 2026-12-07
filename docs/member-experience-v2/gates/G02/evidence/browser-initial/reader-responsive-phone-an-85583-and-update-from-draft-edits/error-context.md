# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: reader-responsive.spec.ts >> phone and reading previews render the same reader and update from draft edits
- Location: frontend\e2e\reader-responsive.spec.ts:55:1

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: locator.click: Test timeout of 60000ms exceeded.
Call log:
  - waiting for getByTestId('date-card-7eb6339a-2c6d-4a29-a9b8-9946be318da8')

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - link "Skip to content" [ref=f1e2] [cursor=pointer]:
    - /url: "#main"
  - button "Open Next.js Dev Tools" [ref=f1e8] [cursor=pointer]
  - alert [ref=f1e12]
  - generic [ref=f1e13]:
    - complementary [ref=f1e14]:
      - link "Grace Community Church · Rooted home" [ref=f1e15] [cursor=pointer]:
        - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - strong [ref=f1e17]: Grace Community Church
        - generic [ref=f1e18]: Rooted Together
      - paragraph [ref=f1e19]: WORKSPACE
      - navigation "Workspace" [ref=f1e20]:
        - link "Dashboard" [ref=f1e21] [cursor=pointer]:
          - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - link "Study Studio" [ref=f1e23] [cursor=pointer]:
          - /url: /studies?church=10000000-0000-4000-8000-000000000001
        - link "People & Groups" [ref=f1e25] [cursor=pointer]:
          - /url: /people?church=10000000-0000-4000-8000-000000000001
        - link "Calendar & Publishing" [ref=f1e27] [cursor=pointer]:
          - /url: /calendar?church=10000000-0000-4000-8000-000000000001
        - link "Engagement" [ref=f1e29] [cursor=pointer]:
          - /url: /engagement?church=10000000-0000-4000-8000-000000000001
        - link "Church Settings" [ref=f1e31] [cursor=pointer]:
          - /url: /settings/church?church=10000000-0000-4000-8000-000000000001
          - generic [aria-hidden] [ref=f1e32]: ⚙
          - text: Church Settings
      - generic [ref=f1e33]:
        - link "c contributor Church team · account" [ref=f1e34] [cursor=pointer]:
          - /url: /user?church=10000000-0000-4000-8000-000000000001
          - generic [ref=f1e35]: c
          - generic [ref=f1e36]:
            - strong [ref=f1e37]: contributor
            - generic [ref=f1e38]: Church team · account
        - link "New workspace / invitation →" [ref=f1e39] [cursor=pointer]:
          - /url: /onboarding
        - button "Sign out" [ref=f1e40] [cursor=pointer]
    - generic [ref=f1e41]:
      - banner [ref=f1e42]:
        - generic [ref=f1e43]:
          - generic [ref=f1e44]: Church workspace
          - combobox "Church workspace" [ref=f1e45]:
            - option "Grace Community Church" [selected]
        - generic [ref=f1e46]:
          - textbox "Search studies" [ref=f1e48]:
            - /placeholder: Search studies… Ctrl K
          - button "Notifications · 6" [ref=f1e50] [cursor=pointer]
      - main [ref=f1e51]:
        - region "Selected study workspace" [ref=f1e52]:
          - generic [ref=f1e53]:
            - generic [ref=f1e54]:
              - generic [ref=f1e55]:
                - paragraph [ref=f1e56]: Study Studio / 2026-10-19
                - heading "Write for your church." [level=1] [ref=f1e57]
              - button "Ask Study Co-Writer" [ref=f1e58] [cursor=pointer]
            - navigation "Study stages" [ref=f1e59]:
              - button "1. Plan" [ref=f1e60] [cursor=pointer]
              - button "2. Build" [ref=f1e61] [cursor=pointer]
              - button "3. Review" [disabled] [ref=f1e62]
              - button "4. Schedule & publish" [disabled] [ref=f1e63]
              - generic [ref=f1e64]: 2026-10-19 · 08:00 · Not started
            - generic [ref=f1e65]:
              - button "← Plan · Choose another date" [ref=f1e66] [cursor=pointer]
              - paragraph [ref=f1e67]: Build · 2026-10-19
              - heading "Write for your church." [level=2] [ref=f1e68]
              - paragraph [ref=f1e69]: Begin with the study members will read. The finished study receives one final approval before publication.
              - button "Create study draft" [ref=f1e70] [cursor=pointer]
              - button "Study date & assignment" [ref=f1e72] [cursor=pointer]
              - button "Delete study" [ref=f1e74] [cursor=pointer]
  - button "Open Study Co-Writer" [ref=f1e75] [cursor=pointer]
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { randomUUID } from 'node:crypto';
  3  | 
  4  | test('church landing and study reader reflow at narrow widths and enlarged text',async({page})=>{
  5  |   test.setTimeout(180_000);
  6  |   for(const path of ['/c/grace']){
  7  |     await page.goto(path);
  8  |     await expect(page.locator('main h1')).toBeVisible();
  9  |     for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
  10 |       await page.setViewportSize({width,height:900});
  11 |       await page.evaluate(size=>{document.documentElement.style.fontSize=`${size}px`;},fontSize);
  12 |       await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{message:`${path}: ${width}px viewport, ${fontSize}px text`}).toBeLessThanOrEqual(1);
  13 |       const clipped=await page.locator('.hero-copy h1,.featured-main h3,.study-title-row h1,.reading-copy,.scripture-card blockquote,.questions-card li p').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className));
  14 |       expect(clipped,`${path}: clipped text at ${width}/${fontSize}`).toEqual([]);
  15 |     }
  16 |     await page.setViewportSize({width:390,height:844});
  17 |     await page.screenshot({path:`frontend/test-results/${path.includes('/studies/')?'reader':'church'}-large-text.png`,fullPage:true});
  18 |   }
  19 | });
  20 | 
  21 | test('published study and populated church landing remain readable with enlarged text',async({page,browser})=>{
  22 |   const church='10000000-0000-4000-8000-000000000001';
  23 |   await expect.poll(async()=>(await page.request.get('/api/v1/auth/options')).status()).toBe(200);
  24 |   await page.goto('/api/v1/auth/login?persona=contributor');await page.waitForURL(url=>!url.pathname.startsWith('/api/'));
  25 |   const session=await(await page.request.get('/api/v1/auth/session')).json();
  26 |   const workspace=await(await page.request.get(`/api/v1/churches/${church}/workspace`)).json();
  27 |   const slot=workspace.slots.find((item:{localDate:string})=>item.localDate==='2026-10-21');
  28 |   const plan=await(await page.request.get(`/api/v1/churches/${church}/plans/${slot.planId}`)).json();
  29 |   const post=async(path:string,body:unknown,etag:string)=>{
  30 |     const response=await page.request.post(`/api/v1/churches/${church}${path}`,{headers:{'x-csrf-token':session.csrfToken,'idempotency-key':randomUUID(),'if-match':etag},data:body});
  31 |     expect(response.ok(),await response.text()).toBe(true);return response.json();
  32 |   };
  33 |   let content=await post(`/plans/${plan.id}/content`,{mode:'manual'},plan.etag);
  34 |   content=await post(`/content/${content.id}/revisions`,{baseRevisionId:content.headRevisionId,payload:{schemaVersion:1,title:'Compassion and restoration: finding a welcoming home in the Father’s gracious love',body:'The father welcomed his returning son.\n\nRepentance and restoration invite us to reflect on compassionate forgiveness.',reflection:'Reflect on the Father’s compassionate welcome and the invitation to return home.',discussionQuestion:'How can we welcome others with compassion?',application:'Offer a gracious welcome this week.',references:['Luke 15:11-32'],outboundPreview:'A reflection on compassion and restoration.'}},content.etag);
  35 |   content=await post(`/content/${content.id}/submit`,{revisionId:content.headRevisionId,approverId:'admin',note:'Disposable responsive-reader fixture.'},content.etag);
  36 |   const reviewerContext=await browser.newContext();const reviewer=await reviewerContext.newPage();
  37 |   await reviewer.goto('/api/v1/auth/login?persona=admin');await reviewer.waitForURL(url=>!url.pathname.startsWith('/api/'));
  38 |   const adminSession=await(await reviewer.request.get('/api/v1/auth/session')).json();
  39 |   const decision=await reviewer.request.post(`/api/v1/churches/${church}/content/${content.id}/decisions`,{headers:{'x-csrf-token':adminSession.csrfToken,'idempotency-key':randomUUID(),'if-match':content.etag},data:{revisionId:content.headRevisionId,expectedHash:content.head.hash,decision:'approve',reason:'Reviewed local layout fixture.'}});
  40 |   expect(decision.ok(),await decision.text()).toBe(true);content=await decision.json();expect(content.livePublicationId).toBeTruthy();
  41 |   const enabled=await reviewer.request.post(`/api/v1/churches/${church}/public-access`,{headers:{'x-csrf-token':adminSession.csrfToken,'idempotency-key':randomUUID()},data:{action:'enable_read',evidence:'Disposable local responsive-reader fixture reviewed for public reading.'}});
  42 |   expect(enabled.ok(),await enabled.text()).toBe(true);
  43 |   for(const path of ['/c/grace',`/c/grace/studies/${content.livePublicationId}`]){
  44 |     await page.goto(path);await expect(page.locator('main h1')).toBeVisible();
  45 |     for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
  46 |       await page.setViewportSize({width,height:900});await page.evaluate(size=>{document.documentElement.style.fontSize=`${size}px`;},fontSize);
  47 |       await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{message:`Published ${path} at ${width}/${fontSize}`}).toBeLessThanOrEqual(1);
  48 |       expect(await page.locator('.featured-main h3,.reading-copy,.study-title-row h1').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className))).toEqual([]);
  49 |     }
  50 |     await page.setViewportSize({width:390,height:844});await page.screenshot({path:`frontend/test-results/${path.includes('/studies/')?'published-reader':'populated-church'}-large-text.png`,fullPage:true});
  51 |   }
  52 |   await reviewerContext.close();
  53 | });
  54 | 
  55 | test('phone and reading previews render the same reader and update from draft edits',async({page})=>{
  56 |   test.setTimeout(60_000);
  57 |   const church='10000000-0000-4000-8000-000000000001';
  58 |   await page.setViewportSize({width:1440,height:1000});
  59 |   await expect.poll(async()=>(await page.request.get('/api/v1/auth/options')).status()).toBe(200);
  60 |   await page.goto('/api/v1/auth/login?persona=contributor');
  61 |   await page.waitForURL(url=>!url.pathname.startsWith('/api/'));
  62 |   const workspace=await (await page.request.get(`/api/v1/churches/${church}/workspace`)).json();
  63 |   const slot=workspace.slots.find((item:{localDate:string})=>item.localDate==='2026-10-19');
  64 |   await page.goto(`/studies?church=${church}&slot=${slot.id}&month=2026-10`);
> 65 |   await page.getByTestId(`date-card-${slot.id}`).click();
     |                                                  ^ Error: locator.click: Test timeout of 60000ms exceeded.
  66 |   const create=page.getByRole('button',{name:'Create study draft',exact:true});
  67 |   if(await create.isVisible())await create.click();
  68 |   await page.getByTestId('content-title').fill('A shared reader preview');
  69 |   await page.getByTestId('content-body').fill('This draft appears in the same reading layout as the published study.');
  70 |   const phone=page.frameLocator('.iphone-reader iframe');
  71 |   await expect(phone.locator('.study-title-row h1')).toHaveText('A shared reader preview');
  72 |   await expect(phone.locator('.study-article')).toContainText('This draft appears in the same reading layout');
  73 |   await page.getByRole('button',{name:'Preview reading',exact:true}).click();
  74 |   const full=page.frameLocator('[aria-label="Published reader draft preview"] iframe');
  75 |   await expect(full.locator('.study-title-row h1')).toHaveText('A shared reader preview');
  76 |   for(const frame of [phone,full]){
  77 |     await expect(frame.locator('.scripture-card')).toBeVisible();
  78 |     await expect(frame.locator('.questions-card')).toBeAttached();
  79 |     expect(await frame.locator('.study-community').count()).toBe(0);
  80 |   }
  81 |   await page.getByTestId('content-title').fill('Updated without saving');
  82 |   await expect(phone.locator('h1')).toHaveText('Updated without saving');
  83 |   await expect(full.locator('h1')).toHaveText('Updated without saving');
  84 |   await page.locator('.iphone-frame').screenshot({path:'frontend/test-results/reader-phone-preview.png'});
  85 |   await page.locator('[aria-label="Published reader draft preview"]').screenshot({path:'frontend/test-results/reader-full-preview.png'});
  86 |   for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
  87 |     await page.setViewportSize({width,height:1000});
  88 |     await full.locator('html').evaluate((element,size)=>{element.style.fontSize=`${size}px`;},fontSize);
  89 |     const overflow=await full.locator('body').evaluate(body=>Array.from(body.querySelectorAll('*')).filter(element=>element.getBoundingClientRect().right>body.ownerDocument.documentElement.clientWidth+1).map(element=>({tag:element.tagName,cls:element.className,right:element.getBoundingClientRect().right})).slice(-12));
  90 |     await expect.poll(()=>full.locator('html').evaluate(element=>element.scrollWidth-element.clientWidth),{message:`Reader preview at ${width}px/${fontSize}px text: ${JSON.stringify(overflow)}`}).toBeLessThanOrEqual(1);
  91 |     const clipped=await full.locator('.study-title-row h1,.reading-copy,.scripture-card blockquote').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className));
  92 |     expect(clipped).toEqual([]);
  93 |   }
  94 | });
  95 | 
```