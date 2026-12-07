# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: settings-views.spec.ts >> settings split keeps church context, functional invitation flow, and four desktop/mobile views
- Location: frontend\e2e\settings-views.spec.ts:25:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Create a Study' })
Expected: visible
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Create a Study' }) with timeout 15000ms
  - waiting for getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Create a Study' })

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
  - button "Notifications · 2"
- main:
  - paragraph: Workspace settings
  - heading "A workspace shaped by your church." [level=1]
  - paragraph: Keep your church identity, local time and workspace appearance in one place.
  - button "Save changes"
  - heading "Church identity" [level=2]
  - paragraph: The name shown in this workspace and the reader experience.
  - strong: Grace Community Church
  - text: Rooted church workspace Church name
  - textbox "Church name": Grace Community Church
  - paragraph: This does not change your sign-in or connected identity provider.
  - heading "Time & locale" [level=2]
  - paragraph: One shared clock for your editorial schedule.
  - text: Church default timezone
  - textbox "Church default timezone":
    - /placeholder: America/New_York
    - text: America/New_York
  - paragraph: Use an IANA timezone. Changing this default does not move approved study dates. Edit each date explicitly to renew its approvals.
  - paragraph: "Schedule preview: 08:00 in America/New_York"
  - heading "Appearance" [level=2]
  - paragraph: Make the church reading experience feel like your own.
  - strong: Church theme
  - text: Colors and reading mode for this church.
  - img "Current theme colors"
  - link "Open theme settings ↗":
    - /url: /theme?church=10000000-0000-4000-8000-000000000001
  - complementary:
    - heading "Account data & privacy" [level=2]
    - paragraph: Requests for your personal account.
    - strong: Take a copy of your data
    - paragraph: Request an export of your account data from this church workspace.
    - button "Request my data export"
    - strong: Request account erasure
    - paragraph: Submit a review request. Nothing is removed immediately, and church records may need to be retained.
    - button "Request account erasure review"
    - heading "Your church, thoughtfully set up." [level=2]
    - paragraph: Church identity, time and appearance apply to everyone. Data and privacy requests apply only to your signed-in account.
    - paragraph:
      - text: Signed in as
      - strong: admin
```

# Test source

```ts
  1  | import { test, expect, type Page } from '@playwright/test';
  2  | import { randomUUID } from 'node:crypto';
  3  | import { mkdirSync } from 'node:fs';
  4  | import axe from 'axe-core';
  5  | 
  6  | const churchId = '10000000-0000-4000-8000-000000000001';
  7  | const evidence = 'BuildPrompts/settings-four-views/evidence';
  8  | mkdirSync(evidence, { recursive: true });
  9  | 
  10 | async function login(page: Page) {
  11 |   await page.goto('/api/v1/auth/login?persona=admin');
  12 |   await page.waitForURL(url => !url.pathname.startsWith('/api/'));
  13 |   expect((await page.request.get('/api/v1/auth/session')).status()).toBe(200);
  14 | }
  15 | 
  16 | async function accessible(page: Page) {
  17 |   await page.addScriptTag({ content: axe.source });
  18 |   const violations = await page.evaluate(async () => {
  19 |     const engine = (window as unknown as { axe: typeof axe }).axe;
  20 |     return (await engine.run(document.querySelector('main')!, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }));
  21 |   });
  22 |   expect(violations).toEqual([]);
  23 | }
  24 | 
  25 | test('settings split keeps church context, functional invitation flow, and four desktop/mobile views', async ({ page }) => {
  26 |   await login(page);
  27 |   await page.goto(`/settings?church=${churchId}`);
  28 |   await expect(page).toHaveURL(`/settings/church?church=${churchId}`);
  29 |   const nav = page.getByRole('navigation', { name: 'Workspace' });
> 30 |   for (const label of ['Dashboard', 'Calendar', 'Create a Study', 'Study Engagement', 'Members & access', 'Church settings', 'Reading & publishing', 'Integrations & assistance']) await expect(nav.getByRole('link', { name: label })).toBeVisible();
     |                                                                                                                                                                                                                                         ^ Error: expect(locator).toBeVisible() failed
  31 |   await expect(nav.getByRole('link', { name: 'Settings', exact: true })).toHaveCount(0);
  32 |   await expect(page.getByRole('heading', { name: 'A workspace shaped by your church.' })).toBeVisible();
  33 |   await accessible(page);
  34 |   await page.screenshot({ path: `${evidence}/church-desktop.png`, fullPage: true });
  35 | 
  36 |   await nav.getByRole('link', { name: 'Reading & publishing' }).click();
  37 |   await expect(page).toHaveURL(`/settings/reading?church=${churchId}`);
  38 |   await expect(page.getByRole('heading', { name: 'A clear path from study to community.' })).toBeVisible();
  39 |   await expect(page.getByRole('heading', { name: 'Public study access' })).toBeVisible();
  40 |   await accessible(page);
  41 |   await page.screenshot({ path: `${evidence}/reading-desktop.png`, fullPage: true });
  42 | 
  43 |   await nav.getByRole('link', { name: 'Integrations & assistance' }).click();
  44 |   await expect(page.getByRole('heading', { name: 'Helpful tools. Thoughtful boundaries.' })).toBeVisible();
  45 |   await expect(page.getByText('External services are disabled by the operator.')).toBeVisible();
  46 |   await page.getByLabel('Denominational and biblical principles').fill('Human church review and Scripture context are required.');
  47 |   await page.getByLabel('Monthly hard token limit').fill('1000000');
  48 |   await page.getByLabel('I confirm the church has permission to use selected sources with these services.').check();
  49 |   await page.getByRole('button', { name: 'Save settings' }).click();
  50 |   await expect(page.getByText('Church Co-Writer guidance and hard limits saved. New conversations use this guidance; existing plans require review.')).toBeVisible();
  51 |   await page.reload();
  52 |   await expect(page.getByLabel('Monthly hard token limit')).toHaveValue('1000000');
  53 |   await accessible(page);
  54 |   await page.screenshot({ path: `${evidence}/integrations-desktop.png`, fullPage: true });
  55 | 
  56 |   await nav.getByRole('link', { name: 'Members & access' }).click();
  57 |   await expect(page.getByRole('heading', { name: 'The people shaping the work.' })).toBeVisible();
  58 |   await accessible(page);
  59 |   await page.getByRole('button', { name: 'Invite person' }).click();
  60 |   const dialog = page.getByRole('dialog');
  61 |   await expect(dialog).toBeVisible();
  62 |   const email = `fixture-${randomUUID()}@rooted.test`;
  63 |   await dialog.getByLabel('First name').fill('Casey');
  64 |   await dialog.getByLabel('Last name').fill('Invitee');
  65 |   await dialog.getByLabel('Email address').fill(email);
  66 |   await dialog.getByRole('button', { name: /Send invitation to/ }).click();
  67 |   await expect(page.getByText(email).first()).toBeVisible();
  68 |   const memberRow = page.getByRole('row').filter({ hasText: 'Riley Morgan' });
  69 |   await memberRow.getByRole('button', { name: 'Edit access' }).click();
  70 |   await page.getByRole('dialog').getByLabel('Reason for change').fill('Verify reversible church access control.');
  71 |   await page.getByRole('dialog').getByRole('button', { name: 'Deactivate access' }).click();
  72 |   await expect(memberRow.getByText('Inactive')).toBeVisible();
  73 |   await memberRow.getByRole('button', { name: 'Edit access' }).click();
  74 |   await page.getByRole('dialog').getByLabel('Reason for change').fill('Restore access after the test.');
  75 |   await page.getByRole('dialog').getByRole('button', { name: 'Reactivate access' }).click();
  76 |   await expect(memberRow.getByText('Active', { exact: true })).toBeVisible();
  77 |   await page.screenshot({ path: `${evidence}/members-desktop.png`, fullPage: true });
  78 | 
  79 |   await page.setViewportSize({ width: 390, height: 844 });
  80 |   await page.reload();
  81 |   await expect(page.getByRole('heading', { name: 'The people shaping the work.' })).toBeVisible();
  82 |   await page.screenshot({ path: `${evidence}/members-mobile.png`, fullPage: true });
  83 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  84 |   await page.getByRole('button', { name: 'Toggle navigation' }).click();
  85 |   await expect(nav.getByRole('link', { name: 'Church settings' })).toBeVisible();
  86 | });
  87 | 
```