// Every test subprocess must stay inside the dedicated G03 loopback cluster.
import assert from 'node:assert/strict';
for (const name of ['DATABASE_URL','TEST_DATABASE_URL','MIGRATION_DATABASE_URL','TEST_MIGRATION_DATABASE_URL']) {
  const url=new URL(process.env[name]??'');
  assert.ok(['postgres:','postgresql:'].includes(url.protocol));
  assert.equal(url.hostname,'127.0.0.1',`${name}: G03 loopback only`);
  assert.equal(url.port,'54350',`${name}: G03 dedicated port only`);
  assert.ok(url.pathname==='/gather_test'||(process.env.GATHER_E2E==='true'&&/^\/gather_e2e_[a-f0-9]{32}$/.test(url.pathname)),`${name}: synthetic test DB only`);
}
assert.equal(process.env.EXTERNAL_SERVICES_ENABLED,'false');
process.loadEnvFile=()=>{};
