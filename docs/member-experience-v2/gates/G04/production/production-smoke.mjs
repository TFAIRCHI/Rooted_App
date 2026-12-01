import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const mode=process.argv[2];assert.ok(['preflight','postdeploy'].includes(mode));
const origin='https://rooted-together.com';
const report={startedAtUtc:new Date().toISOString(),mode:'signed out read only; no media/provider or source/study/session content inspected'};
const get=path=>fetch(origin+path);
const html=await get('/admin/design-preview');assert.equal(html.status,200);assert.match(html.headers.get('cache-control'),/no-store/);assert.match(html.headers.get('x-robots-tag'),/noindex/);report.protectedHtml={status:html.status,noStore:true,noIndex:true};await html.body.cancel();
const api=await get('/api/v1/admin/design-preview');assert.equal(api.status,401);assert.match(api.headers.get('cache-control'),/no-store/);report.protectedApi={status:api.status,noStore:true};await api.body.cancel();
const options=await get('/api/v1/auth/options');assert.deepEqual(await options.json(),{localIssuer:false,demoLogin:false,accessBasedLogin:true});report.authOptions='unchanged';
const home=await get('/api/v1/public/churches/victory-bc/member-v2/homepage');assert.equal(home.status,200);assert.match(home.headers.get('cache-control'),/no-store/);const dto=await home.json();
report.publicHomepage={status:home.status,dtoSha256:createHash('sha256').update(JSON.stringify(dto)).digest('hex'),slug:dto.church.slug,themeRevisionId:dto.theme.revisionId,published:dto.homepage.published,publicationVersion:dto.homepage.publicationVersion,availability:dto.homepage.availability};
assert.equal(dto.homepage.availability.modules.studyReader,false);
for(const path of ['/','/c/victory-bc']){const r=await get(path);assert.equal(r.status,200);await r.body.cancel();report[path]=r.status;}
const studies=await get('/api/v1/public/churches/victory-bc/studies');assert.equal(studies.status,200);await studies.body.cancel();report.publicStudies={status:studies.status,bodyInspected:false};
const canonical='/c/victory-bc/studies/3c603fee-6f0f-47e8-973d-5fdfea6b981f';
const reader=await get(canonical);assert.equal(reader.status,200);await reader.body.cancel();report.canonicalReader=reader.status;
const experience=await get('/api/v1/public/churches/victory-bc/studies/3c603fee-6f0f-47e8-973d-5fdfea6b981f/experience');
assert.equal(experience.status,404);await experience.body.cancel();report.enhancedReaderBeforeActivation=experience.status;
if(mode==='postdeploy'){const before=JSON.parse(await readFile(new URL('./production-preflight-smoke.json',import.meta.url),'utf8'));assert.deepEqual(report.publicHomepage,before.publicHomepage);}
report.status='PASS';report.endedAtUtc=new Date().toISOString();await writeFile(new URL('./production-'+mode+'-smoke.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
