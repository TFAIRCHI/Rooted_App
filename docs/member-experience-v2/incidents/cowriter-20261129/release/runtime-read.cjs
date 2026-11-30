const pg=require('pg'),crypto=require('crypto'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const id='b14cd0e5-bb63-45ae-90eb-bdd2e14c0b7e';
 const {parseMemberV2PilotChurchIds}=await import('./dist/src/infrastructure/config.js');
 const {verifyHomepageSnapshot}=await import('./dist/src/modules/member-v2-homepage.js');
 const grants=[...new Set(JSON.parse(process.env.ROOTED_PREVIEW_ADMIN_USER_IDS||'[]'))].sort();
 const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
 const out={checkedAtUtc:new Date().toISOString(),revision:process.env.CONTAINER_APP_REVISION,globalFlag:process.env.ROOTED_MEMBER_V2_ENABLED,pilotAllowlist:parseMemberV2PilotChurchIds(process.env.ROOTED_MEMBER_V2_PILOT_CHURCH_IDS),previewGrantCount:grants.length,previewGrantFingerprint:hash(grants.join(',')).slice(0,16),packagedKjvSha256:hash(fs.readFileSync('./dist/scripture/kjv-1769-vpl.txt'))};
 if(out.packagedKjvSha256==='7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e'){
  const {resolveKjv}=await import('./dist/src/integrations/kjv.js');
  const {prepareWorkflowRequest}=await import('./dist/src/integrations/study-workflow.js');
  const reading=resolveKjv('John 3:16');assert.equal(reading.verses.length,1);assert.match(reading.verses[0].text,/For God so loved the world/);
  const prepared=prepareWorkflowRequest({kind:'plan',task:'Prepare a hypothetical teaching plan',sourceId:'30000000-0000-4000-8000-000000000001',sourceText:'Synthetic local function argument for John 3:16; no persisted workflow.',allowedReferences:['John 3:16'],profile:'Adult',timeZone:'America/New_York',referenceSunday:'2026-11-29',plan:null,date:null,history:[]});
  assert.equal(prepared.input.scriptureContext[0].reference,'John 3:16');out.pureResolveKjvJohn316=true;out.purePrepareWorkflowRequest=true;out.providerCalls=0;out.persistedWorkflowWrites=0;
 }
 const files=fs.readdirSync('./dist/migrations').filter(x=>x.endsWith('.sql')).sort();assert.equal(files.length,50);
 out.packagedMigrations=files.map(name=>({name,sha256:hash(fs.readFileSync('./dist/migrations/'+name))}));
 const r=await fetch('http://127.0.0.1:4000/health/ready');out.readiness={status:r.status,body:await r.json()};assert.equal(r.status,200);
 const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();
 try{
  await c.query('BEGIN READ ONLY');
  await c.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id','',true),set_config('app.permissions','[]',true)",[id]);
  const heads=(await c.query('SELECT publication_id,version FROM member_experience_homepage_publication_head WHERE church_id=$1',[id])).rows;
  out.publicationHead=heads;
  const rows=(await c.query('SELECT s.church_id,s.id,s.number,s.schema_version,s.public_payload,s.public_canonical_bytes,s.public_hash,s.created_at FROM member_experience_homepage_snapshots s JOIN member_experience_homepage_publication_head h ON h.church_id=s.church_id AND h.publication_id=s.id AND h.version=s.number WHERE s.church_id=$1',[id])).rows;
  out.matchingSnapshotCount=rows.length;
  if(rows[0]){const p=verifyHomepageSnapshot(rows[0]);out.snapshot={integrity:'PASS',publicHash:rows[0].public_hash,createdAt:rows[0].created_at,version:rows[0].number,configurationHomepage:p.configuration.modules.homepage,configurationStudyReader:p.configuration.modules.studyReader,configurationVersion:p.binding.configuration.number};}
  await c.query('ROLLBACK');
 }finally{await c.end();}
 console.log('COWRITER_RUNTIME '+JSON.stringify(out));
})().catch(e=>{console.error('COWRITER_RUNTIME failed code='+String(e.code||e.name));process.exit(1)});
