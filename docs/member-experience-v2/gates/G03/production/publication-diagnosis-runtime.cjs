const pg=require('pg');
(async()=>{
 const id='b14cd0e5-bb63-45ae-90eb-bdd2e14c0b7e';
 const {parseMemberV2PilotChurchIds}=await import('./dist/src/infrastructure/config.js');
 const {verifyHomepageSnapshot,homepagePilotEnabled}=await import('./dist/src/modules/member-v2-homepage.js');
 const settings={memberV2Enabled:process.env.ROOTED_MEMBER_V2_ENABLED==='true',memberV2PilotChurchIds:parseMemberV2PilotChurchIds(process.env.ROOTED_MEMBER_V2_PILOT_CHURCH_IDS)};
 const out={checkedAtUtc:new Date().toISOString(),globalEnabled:settings.memberV2Enabled,allowlistExact:settings.memberV2PilotChurchIds.length===1&&settings.memberV2PilotChurchIds[0]===id,pilotEffective:homepagePilotEnabled(settings,id),revisionExpected:process.env.CONTAINER_APP_REVISION==='rooted-api--g03-homepage-r2-1128'};
 const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();
 try{
  await c.query('BEGIN READ ONLY');
  await c.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id','',true),set_config('app.permissions','[]',true)",[id]);
  out.privateMetadataVisibility='unavailable under empty-permission runtime RLS; no private counts inferred';
  const h=(await c.query('SELECT version FROM member_experience_homepage_publication_head WHERE church_id=$1',[id])).rows;
  out.headCount=h.length;out.headVersion=h[0]?.version??0;
  const rows=(await c.query('SELECT s.church_id,s.id,s.number,s.schema_version,s.public_payload,s.public_canonical_bytes,s.public_hash,s.created_at FROM member_experience_homepage_snapshots s JOIN member_experience_homepage_publication_head h ON h.church_id=s.church_id AND h.publication_id=s.id AND h.version=s.number WHERE s.church_id=$1',[id])).rows;
  out.matchingSnapshotCount=rows.length;
  if(rows[0]){out.snapshotVersion=rows[0].number;out.snapshotCreatedAt=rows[0].created_at;try{const p=verifyHomepageSnapshot(rows[0]);out.integrity='PASS';out.configurationHomepage=p.configuration.modules.homepage;out.configurationStudyReader=p.configuration.modules.studyReader;out.configurationVersion=p.binding.configuration.number;}catch(e){out.integrity='FAIL';out.integrityCode=e.code||e.name;}}
  else out.integrity='NO_HEAD_SELECTED_SNAPSHOT';
  await c.query('ROLLBACK');
 }finally{await c.end();}
 console.log('G03_PUBLICATION_DIAGNOSIS '+JSON.stringify(out));
})().catch(e=>{console.error('G03_PUBLICATION_DIAGNOSIS failed code='+String(e.code||e.name));process.exit(1)});
