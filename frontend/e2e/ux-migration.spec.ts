import {test,expect,type Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';
const church='10000000-0000-4000-8000-000000000001';
async function login(page:Page,persona:string){await page.goto(`/api/v1/auth/login?persona=${persona}`);await page.waitForURL(url=>!url.pathname.startsWith('/api/'));}
async function command(page:Page,path:string,data:unknown,etag?:string){const session=await(await page.request.get('/api/v1/auth/session')).json();return page.request.post(`/api/v1/churches/${church}${path}`,{headers:{'x-csrf-token':session.csrfToken,'idempotency-key':randomUUID(),...(etag?{'if-match':etag}:{})},data});}
test('Figma workspace supports persistent ministry groups and directory membership',async({page})=>{
 await login(page,'admin');await page.goto(`/people?church=${church}`);
 await page.getByRole('button',{name:'＋ Create group',exact:true}).click();const name=`Young Adults ${randomUUID().slice(0,8)}`;
 await page.getByLabel('Group name').fill(name);await page.getByRole('button',{name:'Save',exact:true}).click();
 const card=page.locator('.group-grid .card').filter({hasText:name});await expect(card).toBeVisible();await card.getByRole('button',{name:'View group →'}).click();
 await page.getByRole('button',{name:'Members & leaders',exact:true}).click();await page.getByRole('combobox',{name:'Add person',exact:true}).selectOption({index:1});
 await page.getByRole('button',{name:'Save membership'}).click();await expect(page.getByText('1 members · 0 assigned studies')).toBeVisible();
 await page.reload();await expect(page.getByRole('heading',{name,exact:true}).first()).toBeVisible();await page.getByRole('button',{name:'← All groups'}).click();await expect(page.locator('.group-grid .card').filter({hasText:name})).toContainText('1 members');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('modular studio saves stable ordered blocks and restores them after reload',async({page})=>{
 await login(page,'admin');const series=await(await command(page,'/series',{title:`Migration ${randomUUID()}`,weekAnchor:'2034-04-03',timeZone:'America/New_York',sermonIds:[]})).json();
 const slot=await(await command(page,`/series/${series.id}/slots`,{localDate:'2034-04-03',localTime:'08:00',timeZone:'America/New_York',assigneeIds:['contributor']})).json();
 await login(page,'contributor');await page.goto(`/studies?church=${church}&slot=${slot.id}&month=2034-04`);
 await page.getByRole('button',{name:'Create study draft',exact:true}).click();await expect(page.getByRole('region',{name:'Modular Study Studio'})).toBeVisible();
 await page.locator('.block-library').getByRole('button',{name:'Key truth / Big idea',exact:true}).click();
 await page.getByLabel('Section content · Markdown supported').fill('God is faithful in every season.');await page.getByRole('button',{name:'Move up',exact:true}).click();
 await expect.poll(async()=>{const workspace=await(await page.request.get(`/api/v1/churches/${church}/workspace`)).json();const content=workspace.content.find((item:{slotId:string})=>item.slotId===slot.id);return content?.head?.payload.blocks?.map((block:{type:string})=>block.type);},{timeout:10000}).toEqual(['scripture','introduction','discussion','reflection','key_truth','application']);
 await page.reload();await expect(page.locator('.study-block').filter({hasText:'God is faithful in every season.'})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Study Co-Writer',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Open Study Co-Writer',exact:true})).toBeVisible();await page.getByRole('button',{name:'Study settings',exact:true}).click();
 await page.getByText('Adapt for another audience',{exact:true}).click();await page.getByLabel('Adaptation date').fill('2034-04-03');await page.getByRole('button',{name:'Create audience adaptation'}).click();await page.waitForURL(url=>url.searchParams.get('slot')!==slot.id&&url.searchParams.get('cowriter')==='1');await expect(page.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue(/Tailor.*Young Adults/);
});


test('Figma stages nest after a date, keep actions in view, and share one floating Study Co-Writer',async({page})=>{
 await page.setViewportSize({width:1440,height:900});const failures:string[]=[];page.on('pageerror',error=>failures.push(error.message));
 await login(page,'admin');const series=await(await command(page,'/series',{title:`Stage flow ${randomUUID()}`,weekAnchor:'2036-11-23',timeZone:'America/New_York',sermonIds:[]})).json();
 const slot=await(await command(page,`/series/${series.id}/slots`,{localDate:'2036-11-23',localTime:'08:00',timeZone:'America/New_York',assigneeIds:['contributor']})).json();
 await login(page,'contributor');await page.goto(`/studies?church=${church}&month=2036-11`);
 await page.getByRole('button',{name:/Week 5/}).click();await expect(page.getByRole('region',{name:'Modular Study Studio'})).toHaveCount(0);
 await page.getByTestId(`date-card-${slot.id}`).click();await expect(page.getByLabel('Study month')).toHaveCount(0);
 await page.getByRole('button',{name:'Create study draft',exact:true}).click();await expect(page.getByRole('region',{name:'Modular Study Studio'})).toBeVisible();
 const stages=page.getByRole('navigation',{name:'Study stages',exact:true}).first();
 await expect(page.getByRole('heading',{name:'One final study approval'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Share with your church.'})).toHaveCount(0);
 const stageBox=await stages.boundingBox();expect(stageBox!.y+stageBox!.height).toBeLessThan(900);
 expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1)).toBe(true);
 await page.locator('.block-library').getByRole('button',{name:'Key truth / Big idea',exact:true}).click();await page.getByLabel('Section content · Markdown supported').fill('A faithful next step.');
 await page.getByRole('button',{name:'Ask AI',exact:true}).click();const assistant=page.getByRole('dialog',{name:'Study Co-Writer',exact:true});await expect(assistant).toBeVisible();await expect(assistant.getByText(/Working on: Key truth/)).toBeVisible();
 await assistant.getByRole('textbox',{name:'Message the Study Co-Writer'}).fill('Move this higher up.');await assistant.getByRole('button',{name:'Send planning message'}).click();await expect(assistant.getByRole('region',{name:'Review section change'})).toBeVisible();await assistant.getByRole('button',{name:'Apply section change'}).click();await expect(assistant.getByText(/Section updated in the editor/)).toBeVisible();
 await assistant.getByRole('button',{name:'Clear section context'}).click();await assistant.getByRole('textbox',{name:'Message the Study Co-Writer'}).fill('Help me improve the flow.');await assistant.getByRole('button',{name:'Close Study Co-Writer',exact:true}).click();
 await stages.getByRole('button',{name:'3. Review',exact:true}).click();await expect(page.getByRole('heading',{name:'One final study approval'})).toBeVisible();await expect(page.getByRole('region',{name:'Modular Study Studio'})).toBeHidden();await expect(page.getByRole('heading',{name:'Share with your church.'})).toHaveCount(0);
 await page.reload();await expect(page.getByRole('heading',{name:'One final study approval'})).toBeVisible();
 await page.getByRole('navigation',{name:'Study stages',exact:true}).first().getByRole('button',{name:'4. Schedule & publish',exact:true}).click();await expect(page.getByRole('heading',{name:'Share with your church.'})).toBeVisible();await expect(page.getByRole('heading',{name:'One final study approval'})).toHaveCount(0);await expect(page.getByText(/Publication unlocks after final study approval/)).toBeVisible();
 await page.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('link',{name:'People & Groups'}).click();await page.getByRole('button',{name:'Open Study Co-Writer',exact:true}).click();await expect(page.getByRole('dialog',{name:'Study Co-Writer',exact:true})).toHaveCount(1);await expect(page.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue('Help me improve the flow.');await expect(page.locator('.cowriter-launcher')).toHaveCount(1);
 await page.getByRole('button',{name:'Close Study Co-Writer',exact:true}).click();await page.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('link',{name:'Calendar & Publishing'}).click();await expect(page.getByRole('button',{name:'Open Study Co-Writer',exact:true})).toBeVisible();
 await page.goto(`/studies?church=${church}&slot=${slot.id}&stage=build`);await page.setViewportSize({width:1024,height:768});await expect(page.getByRole('navigation',{name:'Study stages',exact:true}).first()).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'.local/studio-flow-1024.png',fullPage:true});await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(failures).toEqual([]);
});
