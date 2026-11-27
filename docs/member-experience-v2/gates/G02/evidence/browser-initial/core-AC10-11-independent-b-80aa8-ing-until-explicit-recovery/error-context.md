# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: core.spec.ts >> AC10/11 independent browser editors preserve stale and offline writing until explicit recovery
- Location: frontend\e2e\core.spec.ts:247:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  getByTestId('content-title')
Expected: visible
Received: hidden
Timeout:  15000ms

Call log:
  - Expect "toBeVisible" getByTestId('content-title') with timeout 15000ms
  - waiting for getByTestId('content-title')
    32 × locator resolved to <input value="" maxlength="500" id="content-title" data-testid="content-title" placeholder="Give today’s study a title"/>
       - unexpected value "hidden"

```

```yaml
- link "Skip to content":
  - /url: "#main"
- alert
- complementary:
  - link "Grace Community Church · Rooted home":
    - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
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
  - button "Notifications · 4"
- main:
  - region "Selected study workspace":
    - paragraph: Study Studio / 2031-03-17
    - heading "Write for your church." [level=1]
    - button "Ask Study Co-Writer"
    - navigation "Study stages":
      - button "1. Plan"
      - button "2. Build"
      - button "3. Review"
      - button "4. Schedule & publish"
      - text: 2031-03-17 · 08:00 · draft
    - status: Study draft saved to backend
    - navigation "Study builder tools":
      - button "Study builder" [pressed]
      - button "Study settings"
      - button "Images & activities"
      - button "Version history"
    - region "Modular Study Studio":
      - group:
        - heading "Add to your study" [level=3]
        - text: Search blocks
        - textbox "Search blocks"
        - paragraph: Content blocks
        - button "Scripture reading"
        - button "Introduction"
        - button "Key truth / Big idea"
        - button "Discussion question"
        - button "Reflection prompt"
        - button "Application"
        - button "Review quiz"
        - button "Activity / Game"
        - button "Image / media"
        - button "Closing prayer"
        - button "Additional resource"
        - group: Study templates
      - text: Study week
      - strong: Recovery e8122516-10dd-49a9-b213-0066f8fe1762
      - text: Mar 17–Mar 23
      - navigation "Study days":
        - link "Mon 17":
          - /url: "?church=10000000-0000-4000-8000-000000000001&slot=2b9546be-2bed-472a-ab1f-58242c357571&month=2031-03#selected-date-panel"
          - text: Mon
          - strong: "17"
      - group: Study title & audience
      - status
      - button "Drag Scripture reading": ⠿
      - button "Scripture reading Add content to this section"
      - button "Drag Introduction": ⠿
      - button "Introduction Add content to this section"
      - button "Drag Discussion question": ⠿
      - button "Discussion question Add content to this section"
      - button "Drag Reflection prompt": ⠿
      - button "Reflection prompt Add content to this section"
      - button "Drag Application": ⠿
      - button "Application Add content to this section"
      - button "＋ Add a block"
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
          - paragraph: Grace Community Church · 2031-03-17
          - heading "Your study title" [level=3]
          - paragraph
          - heading "Discussion" [level=4]
          - heading "Reflection" [level=4]
          - heading "Application" [level=4]
        - paragraph: Previewing your draft. It is not published or sent.
- button "Open Study Co-Writer"
```

# Test source

```ts
  164 |     return (await response.json()).head.payload.discussionQuestion;
  165 |   }).toBe('What does Peter’s response invite us to consider?');
  166 |   await page.reload();
  167 |   await expect(page.getByTestId('content-title')).toHaveValue('Words of eternal life');
  168 |   await page.setViewportSize({ width: 390, height: 844 });
  169 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  170 |   await auditAccessibility(page);
  171 |   await page.screenshot({ path: 'frontend/test-results/date-first-mobile.png', fullPage: true });
  172 |   await adminContext.close();
  173 | });
  174 | 
  175 | test('AC07/08/09/11/12/22 one contributor approval gates explicit publication and member snapshots', async ({ browser, page }) => {
  176 |   const publicationDate = '2031-02-10';
  177 |   const staffContext = await browser.newContext();
  178 |   const staffPage = await staffContext.newPage();
  179 |   await login(staffPage, 'contributor');
  180 |   const reviewerContext = await browser.newContext();
  181 |   const reviewerPage = await reviewerContext.newPage();
  182 |   await login(reviewerPage, 'admin');
  183 |   const create = async (context: BrowserContext, route: string, body: unknown, etag?: string, status = 201) => {
  184 |     const response = await command(context, 'POST', `/churches/${grace}${route}`, body, etag);
  185 |     expect(response.status(), await response.text()).toBe(status);
  186 |     return response.json();
  187 |   };
  188 |   const series = await create(staffContext, '/series', { title: `Publication ${randomUUID()}`, weekAnchor: publicationDate, timeZone: 'America/New_York', sermonIds: [] });
  189 |   const slot = await create(staffContext, `/series/${series.id}/slots`, { localDate: publicationDate, localTime: '08:00', timeZone: 'America/New_York', assigneeIds: ['contributor'] });
  190 |   let plan = await (await staffContext.request.get(`${baseUrl}/api/v1/churches/${grace}/plans/${slot.planId}`)).json();
  191 |   plan = await create(staffContext, `/plans/${plan.id}/revisions`, { baseRevisionId: plan.headRevisionId, payload: { schemaVersion: 1, title: 'Words of eternal life', primaryScripture: { reference: 'John 6:68', translation: null }, learningObjective: 'Consider Peter’s response in its narrative context.', outline: ['Read John 6:60–69', 'Observe the question and response'], discussionQuestion: 'What does Peter recognize?', notes: '', extensions: [] } }, plan.etag);
  192 |   let content = await create(staffContext, `/plans/${plan.id}/content`, { mode: 'manual' }, plan.etag);
  193 |   const payload = { schemaVersion: 1, title: `Published hope ${randomUUID()}`, body: 'Read John 6:60–69. Consider the setting of Peter’s response.', reflection: 'Pause and reflect on the question Jesus asks.', discussionQuestion: 'What do you notice about Peter’s reply?', application: 'Read the surrounding passage with someone this week.', references: ['John 6:68'], outboundPreview: 'Read today’s reflection with Grace Community.' };
  194 |   content = await create(staffContext, `/content/${content.id}/revisions`, { baseRevisionId: content.headRevisionId, payload }, content.etag);
  195 |   const denied = await command(reviewerContext, 'POST', `/churches/${grace}/content/${content.id}/publish`, { revisionId: content.headRevisionId, approvalId: randomUUID() }, content.etag);
  196 |   expect([404,409]).toContain(denied.status());
  197 |   content = await create(staffContext, `/content/${content.id}/submit`, { revisionId: content.headRevisionId, approverId: 'admin', note: 'Review the exact public revision.' }, content.etag, 200);
  198 |   await reviewerPage.goto(`/studies?church=${grace}&slot=${slot.id}&month=${publicationDate.slice(0, 7)}`);
  199 |   await reviewerPage.getByTestId(`date-card-${slot.id}`).click();
  200 |   await reviewerPage.getByTestId('content-approve').click();
  201 |   await expect.poll(async () => (await (await staffContext.request.get(`${baseUrl}/api/v1/churches/${grace}/content/${content.id}`)).json()).status).toBe('approved');
  202 |   content = await (await staffContext.request.get(`${baseUrl}/api/v1/churches/${grace}/content/${content.id}`)).json();
  203 |   const publishedNow = await command(reviewerContext, 'POST', `/churches/${grace}/content/${content.id}/publish`, { revisionId: content.headRevisionId, approvalId: content.approvalId }, content.etag);
  204 |   expect(publishedNow.status()).toBe(201);
  205 |   content = await (await staffContext.request.get(`${baseUrl}/api/v1/churches/${grace}/content/${content.id}`)).json();
  206 |   expect(content.status).toBe('published');
  207 |   expect(content.livePublicationId).toBeTruthy();
  208 |   const adminContext = await browser.newContext(); const adminPage = await adminContext.newPage();
  209 |   await login(adminPage, 'admin');
  210 |   const reviewed = await command(adminContext, 'POST', `/churches/${grace}/public-access`, { action: 'enable_read', evidence: 'Browser fixture content reviewed for public reading.' });
  211 |   expect(reviewed.status(), await reviewed.text()).toBe(200);
  212 |   expect((await command(adminContext, 'POST', `/churches/${grace}/public-access`, { action: 'enable_engagement' })).status()).toBe(200);
  213 |   expect((await command(adminContext, 'POST', `/churches/${grace}/settings`, { discussionsEnabled: true })).status()).toBe(200);
  214 |   await page.setViewportSize({ width: 390, height: 844 });
  215 |   await page.goto(`/c/grace/studies/${content.livePublicationId}`);
  216 |   expect((await page.request.get('/api/v1/auth/session')).status()).toBe(401);
  217 |   await expect(page.getByRole('heading', { name: payload.title, exact: true })).toBeVisible();
  218 |   await expect(page.getByText(payload.body, { exact: true })).toBeVisible();
  219 |   await page.getByRole('button', { name: /^Like ·/ }).click();
  220 |   await expect(page.getByRole('button', { name: /^Like ·/ })).toHaveAttribute('aria-pressed', 'true');
  221 |   await page.getByLabel('Your name').fill('Browser reader');
  222 |   await page.getByLabel('Your comment').fill('A question from a guest browser.');
  223 |   await page.getByRole('button', { name: 'Submit for review' }).click();
  224 |   await expect(page.getByText('Your comment was submitted for church review.')).toBeVisible();
  225 |   const moderationResponse = await staffContext.request.get(`${baseUrl}/api/v1/churches/${grace}/public-moderation`);
  226 |   expect(moderationResponse.status(), await moderationResponse.text()).toBe(200);
  227 |   const moderation = await moderationResponse.json();
  228 |   const pending = moderation.items.find((item: { body: string; id: string }) => item.body === 'A question from a guest browser.');
  229 |   expect(pending).toBeTruthy();
  230 |   const approvedComment = await command(staffContext, 'POST', `/churches/${grace}/public-moderation/${pending.id}/decision`, { decision: 'approve', reason: 'Reviewed browser fixture.' });
  231 |   expect(approvedComment.status(), await approvedComment.text()).toBe(200);
  232 |   await page.reload();
  233 |   await expect(page.getByText('A question from a guest browser.')).toBeVisible();
  234 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  235 |   await auditAccessibility(page);
  236 |   await page.screenshot({ path: 'frontend/test-results/member-published-mobile.png', fullPage: true });
  237 |   const updated = await create(staffContext, `/content/${content.id}/revisions`, { baseRevisionId: content.headRevisionId, payload: { ...payload, title: 'Unapproved replacement must remain private' } }, content.etag);
  238 |   expect(updated.status).toBe('draft');
  239 |   await page.reload();
  240 |   await expect(page.getByRole('heading', { name: payload.title, exact: true })).toBeVisible();
  241 |   await expect(page.getByText('Unapproved replacement must remain private')).toHaveCount(0);
  242 |   await staffContext.close();
  243 |   await reviewerContext.close();
  244 |   await adminContext.close();
  245 | });
  246 | 
  247 | test('AC10/11 independent browser editors preserve stale and offline writing until explicit recovery', async ({ browser, page }) => {
  248 |   await login(page, 'contributor');
  249 |   const seriesResponse = await command(page.context(), 'POST', `/churches/${grace}/series`, { title: `Recovery ${randomUUID()}`, weekAnchor: '2031-03-17', timeZone: 'America/New_York', sermonIds: [] });
  250 |   expect(seriesResponse.status()).toBe(201);
  251 |   const series = await seriesResponse.json();
  252 |   const slotResponse = await command(page.context(), 'POST', `/churches/${grace}/series/${series.id}/slots`, { localDate: '2031-03-17', localTime: '08:00', timeZone: 'America/New_York', assigneeIds: ['contributor'] });
  253 |   expect(slotResponse.status()).toBe(201);
  254 |   const slot = await slotResponse.json();
  255 |   const basePlan=await(await page.request.get(`/api/v1/churches/${grace}/plans/${slot.planId}`)).json();
  256 |   const createdContent=await command(page.context(),'POST',`/churches/${grace}/plans/${basePlan.id}/content`,{mode:'manual'},basePlan.etag);
  257 |   expect(createdContent.status()).toBe(201);const content=await createdContent.json();
  258 |   const otherContext = await browser.newContext();
  259 |   const otherPage = await otherContext.newPage();
  260 |   await login(otherPage, 'contributor');
  261 |   const route = `/studies?church=${grace}&slot=${slot.id}&month=2031-03`;
  262 |   await page.goto(route);
  263 |   await otherPage.goto(route);
> 264 |   await expect(page.getByTestId('content-title')).toBeVisible();
      |                                                   ^ Error: expect(locator).toBeVisible() failed
  265 |   await expect(otherPage.getByTestId('content-title')).toBeVisible();
  266 |   await otherContext.setOffline(true);
  267 |   await page.getByTestId('content-title').fill('First saved revision');
  268 |   await expect.poll(async () => (await (await page.request.get(`/api/v1/churches/${grace}/content/${content.id}`)).json()).head.payload.title).toBe('First saved revision');
  269 |   await otherPage.getByTestId('content-title').fill('Second contributor working copy');
  270 |   await otherContext.setOffline(false);
  271 |   await expect(otherPage.getByRole('heading', { name: 'A newer content revision exists.' })).toBeVisible();
  272 |   await expect(otherPage.getByTestId('content-title')).toHaveValue('Second contributor working copy');
  273 |   await expect(otherPage.locator('.diff-grid')).toContainText('First saved revision');
  274 |   await otherPage.getByRole('button', { name: 'Use resolved fields against latest revision' }).click();
  275 |   await expect.poll(async () => (await (await page.request.get(`/api/v1/churches/${grace}/content/${content.id}`)).json()).head.payload.title).toBe('Second contributor working copy');
  276 |   await otherContext.setOffline(true);
  277 |   await otherPage.getByTestId('content-reflection').fill('Offline reflection that must survive a reload');
  278 |   await expect(otherPage.locator('.save-status')).toContainText('not synced');
  279 |   await otherContext.setOffline(false);
  280 |   await otherPage.reload();
  281 |   await otherPage.getByRole('button', { name: 'Restore local content' }).click();
  282 |   await expect(otherPage.getByTestId('content-reflection')).toHaveValue('Offline reflection that must survive a reload');
  283 |   await expect.poll(async () => (await (await page.request.get(`/api/v1/churches/${grace}/content/${content.id}`)).json()).head.payload.reflection).toBe('Offline reflection that must survive a reload');
  284 |   await otherContext.close();
  285 | });
  286 | 
```