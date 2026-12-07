import {request} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const origin='http://127.0.0.1:3333',church='10000000-0000-4000-8000-000000000001',foreign='10000000-0000-4000-8000-000000000002';
const results=[];
const guest=await request.newContext({baseURL:origin});
async function login(user,suffix){const c=await request.newContext({baseURL:origin});const r=await c.post('/api/v1/auth/demo-login',{data:{username:user,password:'RootedDemo!2026'+suffix}});assert.equal(r.status(),200,await r.text());return c;}
async function command(c,path,body,etag){const s=await(await c.get('/api/v1/auth/session')).json();const r=await c.post('/api/v1/churches/'+church+path,{headers:{'x-csrf-token':s.csrfToken,'idempotency-key':randomUUID(),...(etag?{'if-match':etag}:{})},data:body});assert.ok(r.ok(),path+': '+r.status()+' '+await r.text());return r.json();}
try{
 for(const port of [4503,4504]){const h=await fetch('http://127.0.0.1:'+port+'/health/ready');assert.equal(h.status,200);assert.equal((await h.json()).tenantIsolation,'enforced');}
 assert.equal((await guest.get('/api/v1/admin/design-preview')).status(),401);
 assert.equal((await guest.get('/api/v1/churches/'+church+'/member-v2/homepage')).status(),401);
 const initial=await(await guest.get('/api/v1/public/churches/grace/member-v2/homepage')).json();assert.equal(initial.homepage.published,false);
 results.push({check:'guest exact artifacts readiness, unpublished homepage and protected preview denial',status:'PASS'});
 for(const[user,suffix,expected]of[['anna.contributor','A',200],['morgan.admin','D',200],['riley.member','C',403]]){
  const c=await login(user,suffix);try{
   assert.equal((await c.get('/api/v1/churches/'+church+'/workspace')).status(),expected);
   assert.equal((await c.get('/api/v1/churches/'+foreign+'/workspace')).status(),404);
   assert.equal((await c.get('/api/v1/admin/design-preview')).status(),403);
   const a=await c.get('/api/v1/churches/'+church+'/member-v2/homepage/access');
   assert.equal(a.status(),200);const access=await a.json();assert.equal(access.canConfigure,expected===200);assert.equal(access.canPublish,user==='morgan.admin');results.push({check:user+' actual fixture access',status:'PASS',homepageAccess:access});
   assert.equal((await c.get('/api/v1/churches/'+church+'/member-v2/homepage')).status(),expected===200?200:403);
   assert.equal((await c.get('/api/v1/churches/'+foreign+'/member-v2/homepage/access')).status(),404);
   if(user==='morgan.admin'){const ps=await(await c.get('/api/v1/churches/'+church+'/providers/status')).json();assert.equal(ps.externalServicesEnabled,false);for(const k of ['openai','transcription','twilio'])assert.equal(ps[k].configured,false);}
  }finally{await c.dispose();}
 }
 assert.equal((await fetch('http://127.0.0.1:4504/v1/public/churches/grace/studies')).status,200);
 results.push({check:'old accepted G02 API on additive050 readiness and public studies',status:'PASS'});
 await writeFile(new URL('./stack-smoke.json',import.meta.url),JSON.stringify({origin,results},null,2));
 console.log(JSON.stringify({results}));
}finally{await guest.dispose();}
