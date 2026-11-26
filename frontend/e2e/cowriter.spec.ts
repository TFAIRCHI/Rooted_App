import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Browser interaction fixtures only. Real authorization/persistence is covered by cowriter-api.test.ts.
test('one Study Co-Writer preserves earlier sources, saves editor changes and explains provider failures', async ({ page }) => {
  const church = '10000000-0000-4000-8000-000000000001', prefix = `/api/v1/churches/${church}`;
  await page.goto('/api/v1/auth/login?persona=contributor');
  await page.waitForURL(url => !url.pathname.startsWith('/api/'));
  const session = await (await page.request.get('/api/v1/auth/session')).json();
  const workspace = await (await page.request.get(prefix + '/workspace')).json();
  const headers = { 'X-CSRF-Token': session.csrfToken, 'Idempotency-Key': randomUUID() };
  const slotResponse = await page.request.post(prefix + `/series/${workspace.series[0].id}/slots`, { headers, data: { localDate: '2026-12-07', localTime: '08:00', timeZone: 'America/New_York', assigneeIds: [session.user.id] } });
  expect(slotResponse.status()).toBe(201); const slot = await slotResponse.json();
  const plan = await (await page.request.get(prefix + '/plans/' + slot.planId)).json();
  const created = await page.request.post(prefix + `/plans/${plan.id}/content`, { headers: { ...headers, 'Idempotency-Key': randomUUID(), 'If-Match': plan.etag }, data: { mode: 'manual' } });
  expect(created.status()).toBe(201); const content = await created.json();
  // Persist a prior conversation/source through the real API, then restore it in the popup.
  const conversationPrefix=prefix+`/content/${content.id}/cowriter`;
  const prior=await page.request.post(conversationPrefix+'/conversations',{headers,data:{}});expect(prior.status()).toBe(201);const priorId=(await prior.json()).id;
  const priorSource=await page.request.post(conversationPrefix+'/sources',{headers,data:{conversationId:priorId,text:'John 6:68. Saved earlier sermon conversation.',confirmed:true,rightsConfirmed:true}});expect(priorSource.status()).toBe(200);

  await page.route('**/study-workflows/chat',async route=>{expect(route.request().postDataJSON().selectedStudyId).toBe(content.id);await route.fulfill({status:503,json:{message:'The AI provider is temporarily unavailable. Your saved study is safe.',requestId:'browser-provider-fixture'}});});
  await page.goto(`/studies?church=${church}&month=2026-12&slot=${slot.id}`);
  await expect(page.getByRole('dialog',{name:'Study Co-Writer',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).click();const panel=page.getByRole('dialog',{name:'Study Co-Writer',exact:true});
  await page.getByRole('button',{name:'Co-writer menu',exact:true}).click();await page.getByLabel('Earlier study conversations').selectOption(priorId);
  await panel.getByText('Earlier reviewed source',{exact:true}).click();await expect(panel.getByText('John 6:68. Saved earlier sermon conversation.',{exact:true})).toBeVisible();await panel.getByRole('button',{name:'Close history',exact:true}).click();
  const before=await panel.boundingBox();await panel.getByRole('textbox',{name:'Message the Study Co-Writer'}).fill('Make this part easier to understand.');await panel.getByRole('button',{name:'Expand planning panel'}).click();expect((await panel.boundingBox())!.width).toBeGreaterThan(before!.width);await panel.getByRole('button',{name:'Restore planning panel size'}).click();
  await panel.getByRole('button',{name:'Close Study Co-Writer'}).click();await page.getByRole('button',{name:'Study settings',exact:true}).click();await page.getByText('Full content editor & message preview',{exact:true}).click();await page.getByTestId('content-title').fill('My retained title');
  await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).click();await panel.getByRole('button',{name:'Send planning message',exact:true}).click();await expect(panel.getByRole('alert')).toContainText('temporarily unavailable');await expect(panel.getByRole('alert')).toContainText('browser-provider-fixture');await expect(panel.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue('Make this part easier to understand.');
  await expect.poll(async()=>{const saved=await(await page.request.get(prefix+`/content/${content.id}`)).json();return saved.head.payload.title;}).toBe('My retained title');
  await page.setViewportSize({width:390,height:844});const bounds=await panel.boundingBox();expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(390);
});
