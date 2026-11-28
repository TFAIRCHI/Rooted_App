// Deliberate fictional stage setup AFTER unchanged-state proof. Existing credential workflow only.
import {request} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const origin='http://127.0.0.1:3333',church='10000000-0000-4000-8000-000000000001';
async function login(user,suffix){const c=await request.newContext({baseURL:origin});const r=await c.post('/api/v1/auth/demo-login',{data:{username:user,password:'RootedDemo!2026'+suffix}});assert.equal(r.status(),200);return c;}
async function command(c,path,body,etag){const s=await(await c.get('/api/v1/auth/session')).json();const r=await c.post('/api/v1/churches/'+church+path,{headers:{'x-csrf-token':s.csrfToken,'idempotency-key':randomUUID(),...(etag?{'if-match':etag}:{})},data:body});assert.ok(r.ok(),path+': '+r.status()+' '+await r.text());return r.json();}
const author=await login('anna.contributor','A'),admin=await login('morgan.admin','D');
try{
 const w=await(await author.get('/api/v1/churches/'+church+'/workspace')).json(),slot=w.slots.find(s=>s.localDate==='2026-10-21');assert.ok(slot);
 const plan=await(await author.get('/api/v1/churches/'+church+'/plans/'+slot.planId)).json();
 let c=await command(author,'/plans/'+plan.id+'/content',{mode:'manual'},plan.etag);
 c=await command(author,'/content/'+c.id+'/revisions',{baseRevisionId:c.headRevisionId,payload:{schemaVersion:1,title:'A welcoming home for the Word',body:'Read John 6:60–69 in context. Peter points us toward the words of eternal life.',reflection:'Pause and consider the gracious welcome in this passage.',discussionQuestion:'How can we welcome a neighbour?',application:'Offer a gracious welcome this week.',references:['John 6:68'],outboundPreview:'Fictional local G03 stage fixture only.'}},c.etag);
 c=await command(author,'/content/'+c.id+'/submit',{revisionId:c.headRevisionId,approverId:'morgan.admin',note:'Fictional local stage fixture for independent visual review.'},c.etag);
 c=await command(admin,'/content/'+c.id+'/decisions',{revisionId:c.headRevisionId,expectedHash:c.head.hash,decision:'approve',reason:'Reviewed fictional local stage fixture; no production content.'},c.etag);
 await command(admin,'/public-access',{action:'enable_read',evidence:'Fictional isolated G03 stage reader fixture only.'});
 const guest=await request.newContext({baseURL:origin});try{const r=await guest.get('/api/v1/public/churches/grace/studies');assert.equal(r.status(),200);const studies=await r.json();await writeFile(new URL('./reading-fixture.json',import.meta.url),JSON.stringify({fictionalOnly:true,workflow:'Anna credential login -> manual draft/revision -> submit to Morgan -> Morgan credential login -> approve -> public-read enable',slotId:slot.id,contentId:c.id,status:c.status,publicStudies:studies},null,2));console.log(JSON.stringify({contentId:c.id,status:c.status,publicStudies:studies}));}finally{await guest.dispose();}
}finally{await author.dispose();await admin.dispose();}
