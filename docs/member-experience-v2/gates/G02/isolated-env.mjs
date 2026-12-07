// Test-process guard: no implicit repository .env or remote database is allowed.
import assert from 'node:assert/strict';
for(const name of ['DATABASE_URL','TEST_DATABASE_URL','MIGRATION_DATABASE_URL','TEST_MIGRATION_DATABASE_URL']){
  const url=new URL(process.env[name]??'');
  assert.ok(['postgres:','postgresql:'].includes(url.protocol));
  assert.equal(url.hostname,'127.0.0.1',`${name} must use disposable loopback PostgreSQL`);
  assert.equal(url.port,'54349');
  if(url.pathname!=='/gather_test'){
    assert.equal(process.env.GATHER_E2E,'true');
    assert.match(url.pathname,/^\/gather_e2e_[a-f0-9]{32}$/);
  }
}
assert.equal(process.env.EXTERNAL_SERVICES_ENABLED,'false');
process.loadEnvFile=()=>{};
