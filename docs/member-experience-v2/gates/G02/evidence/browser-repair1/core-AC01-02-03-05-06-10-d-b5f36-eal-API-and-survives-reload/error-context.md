# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: core.spec.ts >> AC01/02/03/05/06/10 date-first blank manual plan saves through the real API and survives reload
- Location: frontend\e2e\core.spec.ts:137:1

# Error details

```
Error: Automated WCAG checks do not replace human full-process review

expect(received).toEqual(expected) // deep equality

- Expected  -  1
+ Received  + 17

- Array []
+ Array [
+   Object {
+     "id": "color-contrast",
+     "impact": "serious",
+     "nodes": Array [
+       Array [
+         ".unified-study-workflow > .studio-stages[aria-label=\"Study stages\"] > button[type=\"button\"]:nth-child(1)",
+       ],
+       Array [
+         ".unified-study-workflow > .studio-stages[aria-label=\"Study stages\"] > button[type=\"button\"]:nth-child(3)",
+       ],
+       Array [
+         ".unified-study-workflow > .studio-stages[aria-label=\"Study stages\"] > button[type=\"button\"]:nth-child(4)",
+       ],
+     ],
+   },
+ ]
```

# Page snapshot

```yaml
- generic [ref=f2e1]:
  - link "Skip to content" [ref=f2e2] [cursor=pointer]:
    - /url: "#main"
  - button "Open Next.js Dev Tools" [ref=f2e8] [cursor=pointer]
  - alert [ref=f2e12]
  - generic [ref=f2e13]:
    - complementary [ref=f2e14]:
      - link "Grace Community Church · Rooted home" [ref=f2e15] [cursor=pointer]:
        - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - generic [ref=f2e16]: R
        - strong [ref=f2e17]: Grace Community Church
        - generic [ref=f2e18]: Rooted Together
      - paragraph [ref=f2e19]: WORKSPACE
      - navigation "Workspace" [ref=f2e20]:
        - link "Dashboard" [ref=f2e21] [cursor=pointer]:
          - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - link "Study Studio" [ref=f2e23] [cursor=pointer]:
          - /url: /studies?church=10000000-0000-4000-8000-000000000001
        - link "People & Groups" [ref=f2e25] [cursor=pointer]:
          - /url: /people?church=10000000-0000-4000-8000-000000000001
        - link "Calendar & Publishing" [ref=f2e27] [cursor=pointer]:
          - /url: /calendar?church=10000000-0000-4000-8000-000000000001
        - link "Engagement" [ref=f2e29] [cursor=pointer]:
          - /url: /engagement?church=10000000-0000-4000-8000-000000000001
        - link "Church Settings" [ref=f2e31] [cursor=pointer]:
          - /url: /settings/church?church=10000000-0000-4000-8000-000000000001
          - generic [aria-hidden] [ref=f2e32]: ⚙
          - text: Church Settings
      - generic [ref=f2e33]:
        - link "c contributor Church team · account" [ref=f2e34] [cursor=pointer]:
          - /url: /user?church=10000000-0000-4000-8000-000000000001
          - generic [ref=f2e35]: c
          - generic [ref=f2e36]:
            - strong [ref=f2e37]: contributor
            - generic [ref=f2e38]: Church team · account
        - link "New workspace / invitation →" [ref=f2e39] [cursor=pointer]:
          - /url: /onboarding
        - button "Sign out" [ref=f2e40] [cursor=pointer]
    - generic [ref=f2e41]:
      - banner [ref=f2e42]:
        - button "Toggle navigation" [ref=f2e44] [cursor=pointer]: ☰
        - generic [ref=f2e45]:
          - generic [ref=f2e46]: Church workspace
          - combobox "Church workspace" [ref=f2e47]:
            - option "Grace Community Church" [selected]
      - main [ref=f2e48]:
        - region "Selected study workspace" [ref=f2e49]:
          - generic [ref=f2e50]:
            - generic [ref=f2e51]:
              - generic [ref=f2e52]:
                - paragraph [ref=f2e53]: Study Studio / 2031-01-06
                - heading "Words of eternal life" [level=1] [ref=f2e54]
              - button "Ask Study Co-Writer" [ref=f2e55] [cursor=pointer]
            - navigation "Study stages" [ref=f2e56]:
              - button "1. Plan" [ref=f2e57] [cursor=pointer]
              - button "2. Build" [ref=f2e58] [cursor=pointer]
              - button "3. Review" [ref=f2e59] [cursor=pointer]
              - button "4. Schedule & publish" [ref=f2e60] [cursor=pointer]
            - generic [ref=f2e61]:
              - generic [ref=f2e63]:
                - status [ref=f2e64]: Study draft saved to backend
                - generic [ref=f2e66]:
                  - navigation "Study builder tools" [ref=f2e67]:
                    - button "Study builder" [ref=f2e68] [cursor=pointer]
                    - button "Study settings" [pressed] [ref=f2e69] [cursor=pointer]
                    - button "Images & activities" [ref=f2e70] [cursor=pointer]
                    - button "Version history" [ref=f2e71] [cursor=pointer]
                  - generic [ref=f2e72]:
                    - button "Study date & assignment" [ref=f2e74] [cursor=pointer]
                    - button "Delete study" [ref=f2e76] [cursor=pointer]
                    - group [ref=f2e77]:
                      - generic "Full content editor & message preview" [active] [ref=f2e78] [cursor=pointer]
                      - group [ref=f2e79]:
                        - generic [ref=f2e80]:
                          - generic [ref=f2e81]: Day title
                          - textbox "Day title" [ref=f2e82]:
                            - /placeholder: Give today’s study a title
                            - text: Words of eternal life
                        - generic [ref=f2e83]:
                          - generic [ref=f2e84]:
                            - generic [ref=f2e85]: Primary scripture & source links
                            - generic [ref=f2e86]: Optional · one per line
                          - textbox "Primary scripture & source links" [ref=f2e91]:
                            - /placeholder: Add a passage, e.g. John 15:1–8
                            - text: John 6:68
                        - generic [ref=f2e92]:
                          - generic [ref=f2e93]: Study content
                          - generic [ref=f2e94]:
                            - toolbar "Study content formatting" [ref=f2e95]:
                              - combobox "Text style" [ref=f2e96]:
                                - option "Paragraph" [selected]
                                - option "Heading"
                              - button "Bold" [ref=f2e98] [cursor=pointer]:
                                - strong [ref=f2e99]: B
                              - button "Italic" [ref=f2e100] [cursor=pointer]:
                                - emphasis [ref=f2e101]: I
                              - button "Add link" [ref=f2e102] [cursor=pointer]
                              - button "Block quote" [ref=f2e107] [cursor=pointer]: “
                            - textbox "Study content" [ref=f2e108]:
                              - /placeholder: Shape the scripture, reflection, and next step for this day…
                              - text: Read Peter’s response within its narrative context.
                            - generic [ref=f2e109]:
                              - generic [ref=f2e110]:
                                - button "Add media" [ref=f2e111] [cursor=pointer]
                                - button "Preview a local image or video" [ref=f2e114]
                              - generic [ref=f2e115]: 51 characters
                        - generic [ref=f2e116]:
                          - generic [ref=f2e117]:
                            - generic [ref=f2e118]: Reflection prompt
                            - textbox "Reflection prompt" [ref=f2e119]:
                              - /placeholder: Help members slow down and notice…
                          - generic [ref=f2e120]:
                            - generic [ref=f2e121]: Discussion question
                            - textbox "Discussion question" [ref=f2e122]:
                              - /placeholder: Add a question members can answer together…
                              - text: What does Peter’s response invite us to consider?
                        - generic [ref=f2e123]:
                          - generic [ref=f2e124]: Application
                          - textbox "Application" [ref=f2e125]:
                            - /placeholder: One practical next step for the day…
                        - group [ref=f2e126]:
                          - generic "Message preview" [ref=f2e127] [cursor=pointer]
                    - group [ref=f2e128]:
                      - generic "Adapt for another audience" [ref=f2e129] [cursor=pointer]
                    - group [ref=f2e130]:
                      - generic "Distribution · Full Congregation" [ref=f2e131] [cursor=pointer]
                  - generic [ref=f2e132]:
                    - button "Preview reading" [ref=f2e133] [cursor=pointer]
                    - button "Save content" [disabled] [ref=f2e135]
                  - button "Content revisions & comments" [ref=f2e137] [cursor=pointer]
                - generic "Study workflow navigation" [ref=f2e138]:
                  - 'button "Next: Gain Approval" [ref=f2e139] [cursor=pointer]'
              - complementary [ref=f2e140]:
                - complementary "Live member preview" [ref=f2e141]:
                  - generic [ref=f2e142]:
                    - generic [ref=f2e143]:
                      - paragraph [ref=f2e144]: Live preview
                      - heading "See the member view" [level=2] [ref=f2e145]
                    - generic [ref=f2e146]: Draft only
                  - button "Hide phone preview" [expanded] [ref=f2e147] [cursor=pointer]
                  - generic [ref=f2e148]:
                    - tablist "Preview type" [ref=f2e149]:
                      - tab "Member view" [selected] [ref=f2e150] [cursor=pointer]
                      - tab "Message view" [ref=f2e151] [cursor=pointer]
                    - tabpanel "Member view" [ref=f2e152]:
                      - paragraph [ref=f2e153]: Grace Community Church · 2031-01-06
                      - heading "Words of eternal life" [level=3] [ref=f2e154]
                      - paragraph [ref=f2e155]: John 6:68
                      - paragraph [ref=f2e156]: Read Peter’s response within its narrative context.
                      - heading "Discussion" [level=4] [ref=f2e157]
                      - paragraph [ref=f2e158]: What does Peter’s response invite us to consider?
                      - heading "Reflection" [level=4] [ref=f2e159]
                      - heading "Application" [level=4] [ref=f2e160]
                    - paragraph [ref=f2e161]: Previewing your draft. It is not published or sent.
  - button "Open Study Co-Writer" [ref=f2e162] [cursor=pointer]
```

# Test source

```ts
  1   | import { test, expect, type Page, type BrowserContext } from '@playwright/test';
  2   | import { randomUUID } from 'node:crypto';
  3   | import axe, { type AxeResults } from 'axe-core';
  4   | 
  5   | const grace = '10000000-0000-4000-8000-000000000001';
  6   | const riverside = '10000000-0000-4000-8000-000000000002';
  7   | const baseUrl = 'http://127.0.0.1:3002';
  8   | 
  9   | async function openContentFields(page: Page) {
  10  |   await page.getByRole('button', { name: 'Study settings', exact: true }).click();
  11  |   await page.getByText('Full content editor & message preview', { exact: true }).click();
  12  |   await expect(page.getByTestId('content-title')).toBeVisible();
  13  | }
  14  | 
  15  | async function auditAccessibility(page: Page) {
  16  |   await page.addScriptTag({ content: axe.source });
  17  |   const violations = await page.evaluate(async () => {
  18  |     const auditWindow = window as unknown as { axe: { run: (context: Document, options: object) => Promise<AxeResults> } };
  19  |     const results = await auditWindow.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
  20  |     return results.violations.map(violation => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map(node => node.target) }));
  21  |   });
> 22  |   expect(violations, 'Automated WCAG checks do not replace human full-process review').toEqual([]);
      |                                                                                        ^ Error: Automated WCAG checks do not replace human full-process review
  23  | }
  24  | 
  25  | async function login(page: Page, persona: 'admin' | 'contributor' | 'pastor' | 'member') {
  26  |   await page.goto(`/api/v1/auth/login?persona=${persona}`);
  27  |   await page.waitForURL(url => url.origin === baseUrl && !url.pathname.startsWith('/api/'), { timeout: 30_000 });
  28  |   const session = await page.request.get('/api/v1/auth/session');
  29  |   expect(session.status()).toBe(200);
  30  |   return session.json();
  31  | }
  32  | 
  33  | async function command(context: BrowserContext, method: 'POST' | 'PUT', route: string, body: unknown, etag?: string) {
  34  |   const sessionResponse = await context.request.get(`${baseUrl}/api/v1/auth/session`);
  35  |   const session = await sessionResponse.json();
  36  |   return context.request.fetch(`${baseUrl}/api/v1${route}`, {
  37  |     method,
  38  |     headers: { 'X-CSRF-Token': session.csrfToken, 'Idempotency-Key': randomUUID(), ...(etag ? { 'If-Match': etag } : {}) },
  39  |     data: body
  40  |   });
  41  | }
  42  | 
  43  | test('1.1.3 authorized church teams can upload a logo, review object palette, and activate it', async ({ page }) => {
  44  |   await login(page, 'contributor');
  45  |   await page.goto(`/theme?church=${grace}`);
  46  |   await expect(page.getByRole('heading', { name: 'Make Rooted feel like your church.' })).toBeVisible();
  47  |   const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  48  |   await page.locator('#church-logo').setInputFiles({ name: 'grace-logo.png', mimeType: 'image/png', buffer: png });
  49  |   await page.getByRole('button', { name: 'Process logo & suggest palette' }).click();
  50  |   await expect(page.getByRole('heading', { name: '2. Review the logo palette' })).toBeVisible();
  51  |   await page.getByRole('button', { name: 'Save church brand theme' }).click();
  52  |   await expect(page.getByText('Church brand theme saved.')).toBeVisible();
  53  |   await page.goto(`/dashboard?church=${grace}`);
  54  |   await expect(page.locator('.sidebar .brand-logo')).toBeVisible();
  55  | });
  56  | 
  57  | test('1.1.4 church administrators can edit tenant name without replacing Rooted identity', async ({ page }) => {
  58  |   await login(page, 'admin');
  59  |   await page.goto(`/settings/church?church=${grace}`);
  60  |   const name = page.locator('#settings-church-name');
  61  |   await expect(name).toHaveValue('Grace Community Church');
  62  |   await name.fill('Grace Community Church · Rooted Test');
  63  |   await page.getByRole('button', { name: 'Save changes' }).click();
  64  |   await expect(page.locator('.church-name')).toContainText('Grace Community Church · Rooted Test');
  65  |   await expect(page.locator('.sidebar .brand')).toBeVisible();
  66  |   await name.fill('Grace Community Church');
  67  |   await page.getByRole('button', { name: 'Save changes' }).click();
  68  |   await expect(page.locator('.church-name')).toContainText('Grace Community Church');
  69  | });
  70  | 
  71  | test('1.1.5 standalone theme and account pages provide a safe way back home', async ({ page }) => {
  72  |   await login(page, 'admin');
  73  |   await page.goto(`/theme?church=${grace}`);
  74  |   await page.getByRole('link', { name: '← Return to workspace' }).click();
  75  |   await expect(page).toHaveURL(/\/dashboard\?church=/);
  76  |   await page.goto(`/user?church=${grace}`);
  77  |   await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  78  |   await expect(page.locator('input, textarea, select')).toHaveCount(0);
  79  |   await page.getByRole('link', { name: '← Return to workspace' }).click();
  80  |   await expect(page).toHaveURL(/\/dashboard\?church=/);
  81  |   await page.goto('/onboarding');
  82  |   await expect(page.getByRole('banner').getByRole('link', { name: 'Rooted home', exact: true })).toBeVisible();
  83  |   await expect(page.getByText('separate plan and content review')).toHaveCount(0);
  84  |   await expect(page.getByText('Gather', { exact: true })).toHaveCount(0);
  85  | });
  86  | 
  87  | test('public church pages remain readable after sign-out', async ({ page }) => {
  88  |   await login(page, 'member');
  89  |   await page.goto(`/c/grace`);
  90  |   await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  91  |   await page.getByRole('button', { name: 'Sign out' }).click();
  92  |   await expect(page.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
  93  |   expect((await page.request.get('/api/v1/auth/session')).status()).toBe(401);
  94  | });
  95  | 
  96  | test('1.2.0 calendar view toggles with list view and opens all study details in the visible month', async ({ page }) => {
  97  |   await login(page, 'admin');
  98  |   const workspace = await (await page.request.get(`/api/v1/churches/${grace}/workspace`)).json();
  99  |   const parts = new Intl.DateTimeFormat('en-US', { timeZone: workspace.church.timeZone, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  100 |   const currentMonth = `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}`;
  101 |   await page.goto(`/calendar?church=${grace}`);
  102 |   await expect(page.getByRole('button', { name: 'Calendar view' })).toHaveAttribute('aria-pressed', 'true');
  103 |   await expect(page.getByLabel('Study month')).toHaveValue(currentMonth);
  104 |   const currentSlots = workspace.slots.filter((slot: { localDate: string }) => slot.localDate.startsWith(currentMonth));
  105 |   const month = currentSlots.length ? currentMonth : workspace.slots[0].localDate.slice(0, 7);
  106 |   if (month !== currentMonth) await page.getByLabel('Study month').fill(month);
  107 |   const visibleSlots = workspace.slots.filter((slot: { localDate: string }) => slot.localDate.startsWith(month));
  108 |   await expect(page.locator('.calendar-grid')).toBeVisible();
  109 |   await expect(page.locator('.calendar-study')).toHaveCount(visibleSlots.length);
  110 |   for (const study of await page.locator('.calendar-study').all()) {
  111 |     const slotId = await study.getAttribute('data-slot-id');
  112 |     expect(slotId).toBeTruthy();
  113 |     await study.click();
  114 |     const detail = page.getByRole('complementary', { name: 'Selected delivery', exact: true });
  115 |     await expect(detail).toBeVisible();
  116 |     await expect(study).toHaveClass(/selected/);
  117 |     await expect(detail.getByRole('link', { name: 'Manage delivery', exact: true })).toHaveAttribute('href', `/studies?church=${grace}&slot=${slotId}&stage=publish`);
  118 |     await expect(detail.getByRole('link', { name: 'Review study', exact: true })).toHaveAttribute('href', `/studies?church=${grace}&slot=${slotId}&stage=review`);
  119 |   }
  120 |   await page.getByRole('button', { name: 'List view' }).click();
  121 |   await expect(page.getByTestId('date-selector')).toBeVisible();
  122 | });
```