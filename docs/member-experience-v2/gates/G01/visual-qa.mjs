import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.addCookies([{name:'gather_session',value:'g01-local-qa',url:'http://127.0.0.1:3312'}]);
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const tab=n=>page.getByRole('navigation',{name:'Design gallery sections'}).getByRole('button',{name:n,exact:true});
const button=n=>page.getByRole('button',{name:n,exact:true});
try{
await page.goto('http://127.0.0.1:3312/admin/design-preview');
await tab('Bible Games').click();await button('Memory Cards').last().click();await button('Start practice').click();
assert.equal(await page.getByRole('button',{name:/^Good/}).isDisabled(),true);
await page.getByRole('button',{name:/Reveal passage:/}).focus();await page.keyboard.press('Enter');assert.equal(await page.getByRole('button',{name:/Hide passage:/}).count(),1);await page.getByRole('button',{name:/^Good/}).click();assert.match(await page.locator('body').innerText(),/PRIVATE PRACTICE · 2 \/ 3/);console.log('PASS Memory keyboard flip, rating unlock, Good schedule and next card');
await button('Bible Knowledge').last().click();await page.getByRole('button',{name:/Begin the study/}).click();await button('Check answer').click();console.log('KNOWLEDGE invalid',await page.getByRole('status').allTextContents());await page.getByRole('radio',{name:/Where your treasure is/}).focus();await page.keyboard.press('Space');await button('Check answer').click();assert.match(await page.locator('body').innerText(),/Correct answer/);console.log('PASS Knowledge invalid selection and keyboard correct answer, explanation revealed');
await button('Biblical Timeline').last().click();await page.getByRole('button',{name:/Begin timeline/}).click();await page.getByRole('button',{name:/Move .* later/}).first().focus();await page.keyboard.press('Space');assert.match(await page.locator('body').innerText(),/moved to position 2/);console.log('PASS Timeline keyboard reorder');
await tab('Church admin').click();await button('Homepage builder').click();await page.getByLabel('Church name',{exact:true}).fill('QA synthetic church');await button('Publish demo configuration').click();assert.equal(await button('Restore previous').isEnabled(),true);await button('Restore previous').click();assert.equal(await page.getByLabel('Church name',{exact:true}).inputValue(),'Victory Baptist Church');console.log('PASS Builder edit/publish/restore');
await page.setViewportSize({width:320,height:844});await tab('Home').click();await button('Menu').click();assert.equal(await button('Bible Games').count()>1,true);await button('Menu').click();console.log('PASS mobile menu toggle');
console.log('MOBILE home metrics',await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,tiles:[...document.querySelectorAll('button')].filter(e=>e.textContent.includes('Recall the words')).map(e=>({width:e.clientWidth,display:getComputedStyle(e).display})),smallTargets:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth&&e.offsetHeight<44).map(e=>({text:e.textContent.trim(),height:e.offsetHeight}))})));
await tab('Bible Games').click();for(const name of ['Memory Cards','Bible Knowledge','Biblical Timeline']){await button(name).last().click();console.log('MOBILE game',name,await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth})));}
console.log('ERRORS',errors);assert.deepEqual(errors,[]);
}finally{await browser.close();}
