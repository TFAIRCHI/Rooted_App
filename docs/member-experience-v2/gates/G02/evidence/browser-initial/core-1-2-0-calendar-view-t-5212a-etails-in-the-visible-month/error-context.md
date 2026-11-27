# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: core.spec.ts >> 1.2.0 calendar view toggles with list view and opens all study details in the visible month
- Location: frontend\e2e\core.spec.ts:90:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('.calendar-detail-summary')
Expected: visible
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('.calendar-detail-summary') with timeout 15000ms
  - waiting for locator('.calendar-detail-summary')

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
  - link "a admin Church team · account":
    - /url: /user?church=10000000-0000-4000-8000-000000000001
    - text: a
    - strong: admin
    - text: Church team · account
  - link "New workspace / invitation →":
    - /url: /onboarding
  - button "Sign out"
- banner:
  - text: Church workspace
  - combobox "Church workspace":
    - option "Grace Community Church" [selected]
    - option "Riverside Church"
  - textbox "Search studies":
    - /placeholder: Search studies… Ctrl K
  - button "Notifications"
- main:
  - paragraph: Calendar & Publishing
  - heading "A rhythm for growing together" [level=1]
  - paragraph: Choose a date, write the study, gain one final approval, then publish.
  - heading "Study dates" [level=2]
  - button "Previous month": ←
  - text: Month
  - textbox "Study month": 2026-11
  - button "Next month": →
  - button "This month"
  - text: America/New_York
  - group "Calendar display":
    - button "List view"
    - button "Calendar view" [pressed]
  - text: Ministry or group
  - combobox "Ministry or group":
    - option "All groups" [selected]
  - heading "November 2026" [level=2]
  - region "Study calendar":
    - text: Approved / published Draft / awaiting approval Not started Sun Mon Tue Wed Thu Fri Sat 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29
    - button "Words of life, Sunday, November 29, 2026, draft":
      - strong: 8:00 AM
      - text: Words of life draft
    - text: "30"
    - paragraph: Select a study to change its date with the date picker. Published dates stay fixed.
  - complementary "Selected delivery":
    - paragraph: Sunday, November 29, 2026
    - heading "Words of life" [level=2]
    - paragraph: 8:00 AM · America/New_York
    - paragraph: draft
    - link "Manage delivery":
      - /url: /studies?church=10000000-0000-4000-8000-000000000001&slot=374eab97-e6bd-4d70-b8fe-e1b2475528eb&stage=publish
    - link "Review study":
      - /url: /studies?church=10000000-0000-4000-8000-000000000001&slot=374eab97-e6bd-4d70-b8fe-e1b2475528eb&stage=review
    - button "Study date & assignment"
  - button "+ Add a study date"
  - heading "This study is unavailable" [level=2]
  - paragraph: The study was removed or you no longer have access.
```

# Test source

```ts
  5   | const grace = '10000000-0000-4000-8000-000000000001';
  6   | const riverside = '10000000-0000-4000-8000-000000000002';
  7   | const baseUrl = 'http://127.0.0.1:3002';
  8   | 
  9   | async function auditAccessibility(page: Page) {
  10  |   await page.addScriptTag({ content: axe.source });
  11  |   const violations = await page.evaluate(async () => {
  12  |     const auditWindow = window as unknown as { axe: { run: (context: Document, options: object) => Promise<AxeResults> } };
  13  |     const results = await auditWindow.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
  14  |     return results.violations.map(violation => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map(node => node.target) }));
  15  |   });
  16  |   expect(violations, 'Automated WCAG checks do not replace human full-process review').toEqual([]);
  17  | }
  18  | 
  19  | async function login(page: Page, persona: 'admin' | 'contributor' | 'pastor' | 'member') {
  20  |   await page.goto(`/api/v1/auth/login?persona=${persona}`);
  21  |   await page.waitForURL(url => url.origin === baseUrl && !url.pathname.startsWith('/api/'), { timeout: 30_000 });
  22  |   const session = await page.request.get('/api/v1/auth/session');
  23  |   expect(session.status()).toBe(200);
  24  |   return session.json();
  25  | }
  26  | 
  27  | async function command(context: BrowserContext, method: 'POST' | 'PUT', route: string, body: unknown, etag?: string) {
  28  |   const sessionResponse = await context.request.get(`${baseUrl}/api/v1/auth/session`);
  29  |   const session = await sessionResponse.json();
  30  |   return context.request.fetch(`${baseUrl}/api/v1${route}`, {
  31  |     method,
  32  |     headers: { 'X-CSRF-Token': session.csrfToken, 'Idempotency-Key': randomUUID(), ...(etag ? { 'If-Match': etag } : {}) },
  33  |     data: body
  34  |   });
  35  | }
  36  | 
  37  | test('1.1.3 authorized church teams can upload a logo, review object palette, and activate it', async ({ page }) => {
  38  |   await login(page, 'contributor');
  39  |   await page.goto(`/theme?church=${grace}`);
  40  |   await expect(page.getByRole('heading', { name: 'Make Rooted feel like your church.' })).toBeVisible();
  41  |   const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  42  |   await page.locator('#church-logo').setInputFiles({ name: 'grace-logo.png', mimeType: 'image/png', buffer: png });
  43  |   await page.getByRole('button', { name: 'Process logo & suggest palette' }).click();
  44  |   await expect(page.getByRole('heading', { name: '2. Review the logo palette' })).toBeVisible();
  45  |   await page.getByRole('button', { name: 'Save church brand theme' }).click();
  46  |   await expect(page.getByText('Church brand theme saved.')).toBeVisible();
  47  |   await page.goto(`/dashboard?church=${grace}`);
  48  |   await expect(page.locator('.sidebar .brand-logo')).toBeVisible();
  49  | });
  50  | 
  51  | test('1.1.4 church administrators can edit tenant name without replacing Rooted identity', async ({ page }) => {
  52  |   await login(page, 'admin');
  53  |   await page.goto(`/settings/church?church=${grace}`);
  54  |   const name = page.locator('#settings-church-name');
  55  |   await expect(name).toHaveValue('Grace Community Church');
  56  |   await name.fill('Grace Community Church · Rooted Test');
  57  |   await page.getByRole('button', { name: 'Save changes' }).click();
  58  |   await expect(page.locator('.church-name')).toContainText('Grace Community Church · Rooted Test');
  59  |   await expect(page.locator('.sidebar .brand')).toBeVisible();
  60  |   await name.fill('Grace Community Church');
  61  |   await page.getByRole('button', { name: 'Save changes' }).click();
  62  |   await expect(page.locator('.church-name')).toContainText('Grace Community Church');
  63  | });
  64  | 
  65  | test('1.1.5 standalone theme and account pages provide a safe way back home', async ({ page }) => {
  66  |   await login(page, 'admin');
  67  |   await page.goto(`/theme?church=${grace}`);
  68  |   await page.getByRole('link', { name: '← Return to workspace' }).click();
  69  |   await expect(page).toHaveURL(/\/dashboard\?church=/);
  70  |   await page.goto(`/user?church=${grace}`);
  71  |   await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  72  |   await expect(page.locator('input, textarea, select')).toHaveCount(0);
  73  |   await page.getByRole('link', { name: '← Return to workspace' }).click();
  74  |   await expect(page).toHaveURL(/\/dashboard\?church=/);
  75  |   await page.goto('/onboarding');
  76  |   await expect(page.getByRole('banner').getByRole('link', { name: 'Rooted home', exact: true })).toBeVisible();
  77  |   await expect(page.getByText('separate plan and content review')).toHaveCount(0);
  78  |   await expect(page.getByText('Gather', { exact: true })).toHaveCount(0);
  79  | });
  80  | 
  81  | test('public church pages remain readable after sign-out', async ({ page }) => {
  82  |   await login(page, 'member');
  83  |   await page.goto(`/c/grace`);
  84  |   await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  85  |   await page.getByRole('button', { name: 'Sign out' }).click();
  86  |   await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
  87  |   expect((await page.request.get('/api/v1/auth/session')).status()).toBe(401);
  88  | });
  89  | 
  90  | test('1.2.0 calendar view toggles with list view and opens all study details in the visible month', async ({ page }) => {
  91  |   await login(page, 'admin');
  92  |   const workspace = await (await page.request.get(`/api/v1/churches/${grace}/workspace`)).json();
  93  |   const parts = new Intl.DateTimeFormat('en-US', { timeZone: workspace.church.timeZone, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  94  |   const currentMonth = `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}`;
  95  |   await page.goto(`/calendar?church=${grace}`);
  96  |   await expect(page.getByRole('button', { name: 'Calendar view' })).toHaveAttribute('aria-pressed', 'true');
  97  |   await expect(page.getByLabel('Study month')).toHaveValue(currentMonth);
  98  |   const currentSlots = workspace.slots.filter((slot: { localDate: string }) => slot.localDate.startsWith(currentMonth));
  99  |   const month = currentSlots.length ? currentMonth : workspace.slots[0].localDate.slice(0, 7);
  100 |   if (month !== currentMonth) await page.getByLabel('Study month').fill(month);
  101 |   const visibleSlots = workspace.slots.filter((slot: { localDate: string }) => slot.localDate.startsWith(month));
  102 |   await expect(page.locator('.calendar-grid')).toBeVisible();
  103 |   await expect(page.locator('.calendar-study')).toHaveCount(visibleSlots.length);
  104 |   await page.locator('.calendar-study').first().click();
> 105 |   await expect(page.locator('.calendar-detail-summary')).toBeVisible();
      |                                                          ^ Error: expect(locator).toBeVisible() failed
  106 |   await page.getByRole('button', { name: 'List view' }).click();
  107 |   await expect(page.getByTestId('date-selector')).toBeVisible();
  108 | });
  109 | 
  110 | test('AC13/14 real OIDC session denies unauthenticated, foreign-tenant and implicit approval access', async ({ browser, page }) => {
  111 |   expect((await page.request.get(`/api/v1/churches/${grace}/workspace`)).status()).toBe(401);
  112 |   await login(page, 'contributor');
  113 |   expect((await page.request.get(`/api/v1/churches/${grace}/workspace`)).status()).toBe(200);
  114 |   expect((await page.request.get(`/api/v1/churches/${riverside}/workspace`)).status()).toBe(404);
  115 |   const memberContext = await browser.newContext();
  116 |   const memberPage = await memberContext.newPage();
  117 |   await login(memberPage, 'member');
  118 |   const denied = await command(memberContext, 'POST', `/churches/${grace}/sermons`, { title: 'Forbidden', preachedDate: '2026-10-18', speaker: 'Member', passages: [], notes: '' });
  119 |   expect(denied.status()).toBe(403);
  120 |   await memberContext.close();
  121 | });
  122 | 
  123 | test('AC01/02/03/05/06/10 date-first blank manual plan saves through the real API and survives reload', async ({ page, browser }) => {
  124 |   const adminContext = await browser.newContext();
  125 |   const adminPage = await adminContext.newPage();
  126 |   await login(adminPage, 'admin');
  127 |   const sermonTitle = `Browser sermon ${randomUUID()}`;
  128 |   await adminPage.goto('/sermons');
  129 |   await adminPage.getByLabel(/^Sermon title/).fill(sermonTitle);
  130 |   await adminPage.getByLabel(/^Speaker/).fill('Pastor Jordan');
  131 |   await adminPage.getByLabel('Source notes', { exact: true }).fill('Fictional church-authored sermon notes: read John 6:60–69 in context.');
  132 |   await adminPage.getByRole('checkbox', { name: 'I have permission to use these sermon notes.' }).check();
  133 |   const captured = adminPage.waitForResponse(response => response.url().endsWith(`/churches/${grace}/sermons`) && response.request().method() === 'POST');
  134 |   await adminPage.getByRole('button', { name: 'Save sermon', exact: true }).click();
  135 |   const sermonResponse = await captured;
  136 |   expect(sermonResponse.status()).toBe(201);
  137 |   const sermon = await sermonResponse.json();
  138 |   const seriesResponse = await command(adminContext, 'POST', `/churches/${grace}/series`, { title: `Browser week ${randomUUID()}`, weekAnchor: '2031-01-06', timeZone: 'America/New_York', sermonIds: [sermon.id] });
  139 |   expect(seriesResponse.status()).toBe(201);
  140 |   const series = await seriesResponse.json();
  141 |   const slotResponse = await command(adminContext, 'POST', `/churches/${grace}/series/${series.id}/slots`, { localDate: '2031-01-06', localTime: '08:00', timeZone: 'America/New_York', assigneeIds: ['contributor'] });
  142 |   expect(slotResponse.status()).toBe(201);
  143 |   const slot = await slotResponse.json();
  144 |   await login(page, 'contributor');
  145 |   await page.goto(`/studies?church=${grace}&slot=${slot.id}&month=2031-01`);
  146 |   await expect(page.getByTestId('date-selector')).toBeVisible();
  147 |   await page.getByTestId(`date-card-${slot.id}`).click();
  148 |   await expect(page.getByText('Source & planning notes (optional)', { exact: true })).toHaveCount(0);
  149 |   const createdContent = page.waitForResponse(response => /\/plans\/[^/]+\/content$/.test(response.url()) && response.request().method()==='POST');
  150 |   await page.getByRole('button',{name:'Create study draft',exact:true}).click();
  151 |   const content = await (await createdContent).json();
  152 |   for (const field of ['content-title', 'content-references', 'content-body', 'content-reflection', 'content-question', 'content-application']) {
  153 |     await expect(page.getByTestId(field)).toHaveValue('');
  154 |   }
  155 |   const dates = await page.getByTestId('date-selector').boundingBox();
  156 |   const pane = await page.locator('.content-section').boundingBox();
  157 |   expect(dates && pane && dates.y < pane.y).toBeTruthy();
  158 |   await page.getByTestId('content-title').fill('Words of eternal life');
  159 |   await page.getByTestId('content-references').fill('John 6:68');
  160 |   await page.getByTestId('content-body').fill('Read Peter’s response within its narrative context.');
  161 |   await page.getByTestId('content-question').fill('What does Peter’s response invite us to consider?');
  162 |   await expect.poll(async () => {
  163 |     const response = await page.request.get(`/api/v1/churches/${grace}/content/${content.id}`);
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
```