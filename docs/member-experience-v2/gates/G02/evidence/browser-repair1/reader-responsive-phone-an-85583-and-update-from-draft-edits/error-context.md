# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: reader-responsive.spec.ts >> phone and reading previews render the same reader and update from draft edits
- Location: frontend\e2e\reader-responsive.spec.ts:55:1

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator: locator('.iphone-reader iframe').contentFrame().locator('.study-title-row h1')
Expected: "A shared reader preview"
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toHaveText" locator('.iphone-reader iframe').contentFrame().locator('.study-title-row h1') with timeout 15000ms
  - waiting for locator('.iphone-reader iframe').contentFrame().locator('.study-title-row h1')

```

```yaml
- link "Skip to content":
  - /url: "#main"
- alert
- complementary:
  - link "Grace Community Church · Rooted home":
    - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
    - text: R
    - strong: Grace Community Church
    - text: Rooted Together
  - paragraph: WORKSPACE
  - navigation "Workspace":
    - link "Dashboard":
      - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
    - link "Study Studio":
      - /url: /studies?church=10000000-0000-4000-8000-000000000001
    - link "People & Groups":
      - /url: /people?church=10000000-0000-4000-8000-000000000001
    - link "Calendar & Publishing":
      - /url: /calendar?church=10000000-0000-4000-8000-000000000001
    - link "Engagement":
      - /url: /engagement?church=10000000-0000-4000-8000-000000000001
    - link "Church Settings":
      - /url: /settings/church?church=10000000-0000-4000-8000-000000000001
  - link "c contributor Church team · account":
    - /url: /user?church=10000000-0000-4000-8000-000000000001
    - text: c
    - strong: contributor
    - text: Church team · account
  - link "New workspace / invitation →":
    - /url: /onboarding
  - button "Sign out"
- banner:
  - text: Church workspace
  - combobox "Church workspace":
    - option "Grace Community Church" [selected]
  - textbox "Search studies":
    - /placeholder: Search studies… Ctrl K
  - button "Notifications · 6"
- main:
  - region "Selected study workspace":
    - paragraph: Study Studio / 2026-10-19
    - heading "A shared reader preview" [level=1]
    - button "Ask Study Co-Writer"
    - navigation "Study stages":
      - button "1. Plan"
      - button "2. Build"
      - button "3. Review"
      - button "4. Schedule & publish"
      - text: 2026-10-19 · 08:00 · draft
    - status: Full-study content saved to backend
    - navigation "Study builder tools":
      - button "Study builder"
      - button "Study settings" [pressed]
      - button "Images & activities"
      - button "Version history"
    - button "Study date & assignment"
    - button "Delete study"
    - group:
      - text: Full content editor & message preview
      - group:
        - text: Day title
        - textbox "Day title":
          - /placeholder: Give today’s study a title
          - text: A shared reader preview
        - text: Primary scripture & source links Optional · one per line
        - textbox "Primary scripture & source links":
          - /placeholder: Add a passage, e.g. John 15:1–8
        - text: Study content
        - toolbar "Study content formatting":
          - combobox "Text style":
            - option "Paragraph" [selected]
            - option "Heading"
          - button "Bold":
            - strong: B
          - button "Italic":
            - emphasis: I
          - button "Add link"
          - button "Block quote": “
        - textbox "Study content":
          - /placeholder: Shape the scripture, reflection, and next step for this day…
          - text: This draft appears in the same reading layout as the published study.
        - button "Add media"
        - button "Preview a local image or video"
        - text: 69 characters Reflection prompt
        - textbox "Reflection prompt":
          - /placeholder: Help members slow down and notice…
        - text: Discussion question
        - textbox "Discussion question":
          - /placeholder: Add a question members can answer together…
        - text: Application
        - textbox "Application":
          - /placeholder: One practical next step for the day…
        - group: Message preview
    - group: Adapt for another audience
    - group: Distribution · Full Congregation
    - button "Preview reading"
    - button "Save content" [disabled]
    - button "Content revisions & comments"
    - 'button "Next: Gain Approval"'
    - complementary:
      - complementary "Live member preview":
        - paragraph: Live preview
        - heading "See the member view" [level=2]
        - text: Draft only
        - button "Hide phone preview" [expanded]
        - tablist "Preview type":
          - tab "Member view" [selected]
          - tab "Message view"
        - tabpanel "Member view":
          - paragraph: Grace Community Church · 2026-10-19
          - heading "A shared reader preview" [level=3]
          - paragraph
          - paragraph: This draft appears in the same reading layout as the published study.
          - heading "Discussion" [level=4]
          - heading "Reflection" [level=4]
          - heading "Application" [level=4]
        - paragraph: Previewing your draft. It is not published or sent.
- button "Open Study Co-Writer"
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
  65 |   await expect(page.getByRole('region',{name:'Selected study workspace',exact:true})).toBeVisible();
  66 |   const create=page.getByRole('button',{name:'Create study draft',exact:true});
  67 |   if(await create.isVisible())await create.click();
  68 |   await page.getByRole('button',{name:'Study settings',exact:true}).click();
  69 |   await page.getByText('Full content editor & message preview',{exact:true}).click();
  70 |   await page.getByTestId('content-title').fill('A shared reader preview');
  71 |   await page.getByTestId('content-body').fill('This draft appears in the same reading layout as the published study.');
  72 |   const phone=page.frameLocator('.iphone-reader iframe');
> 73 |   await expect(phone.locator('.study-title-row h1')).toHaveText('A shared reader preview');
     |                                                      ^ Error: expect(locator).toHaveText(expected) failed
  74 |   await expect(phone.locator('.study-article')).toContainText('This draft appears in the same reading layout');
  75 |   await page.getByRole('button',{name:'Preview reading',exact:true}).click();
  76 |   const full=page.frameLocator('[aria-label="Published reader draft preview"] iframe');
  77 |   await expect(full.locator('.study-title-row h1')).toHaveText('A shared reader preview');
  78 |   for(const frame of [phone,full]){
  79 |     await expect(frame.locator('.scripture-card')).toBeVisible();
  80 |     await expect(frame.locator('.questions-card')).toBeAttached();
  81 |     expect(await frame.locator('.study-community').count()).toBe(0);
  82 |   }
  83 |   await page.getByTestId('content-title').fill('Updated without saving');
  84 |   await expect(phone.locator('h1')).toHaveText('Updated without saving');
  85 |   await expect(full.locator('h1')).toHaveText('Updated without saving');
  86 |   await page.locator('.iphone-frame').screenshot({path:'frontend/test-results/reader-phone-preview.png'});
  87 |   await page.locator('[aria-label="Published reader draft preview"]').screenshot({path:'frontend/test-results/reader-full-preview.png'});
  88 |   for(const width of [320,390,768,1440])for(const fontSize of [16,24,32]){
  89 |     await page.setViewportSize({width,height:1000});
  90 |     await full.locator('html').evaluate((element,size)=>{element.style.fontSize=`${size}px`;},fontSize);
  91 |     const overflow=await full.locator('body').evaluate(body=>Array.from(body.querySelectorAll('*')).filter(element=>element.getBoundingClientRect().right>body.ownerDocument.documentElement.clientWidth+1).map(element=>({tag:element.tagName,cls:element.className,right:element.getBoundingClientRect().right})).slice(-12));
  92 |     await expect.poll(()=>full.locator('html').evaluate(element=>element.scrollWidth-element.clientWidth),{message:`Reader preview at ${width}px/${fontSize}px text: ${JSON.stringify(overflow)}`}).toBeLessThanOrEqual(1);
  93 |     const clipped=await full.locator('.study-title-row h1,.reading-copy,.scripture-card blockquote').evaluateAll(elements=>elements.filter(element=>element.scrollWidth>element.clientWidth+1).map(element=>element.className));
  94 |     expect(clipped).toEqual([]);
  95 |   }
  96 | });
  97 | 
```