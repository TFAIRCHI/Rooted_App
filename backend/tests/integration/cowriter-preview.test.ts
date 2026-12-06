import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import { buildApp } from '../../src/app.js';
import { config } from '../../src/infrastructure/config.js';
import { Database } from '../../src/infrastructure/database.js';
import { migrate } from '../../src/infrastructure/migrate.js';
import { previewDatabase, previewRole } from '../../src/infrastructure/cowriter-preview.js';
import { previewChurch, seedCowriterPreview } from '../../src/infrastructure/cowriter-preview-seed.js';

test('isolated preview database, migration, authorization and effect boundaries', async () => {
  const root = new URL(process.env.TEST_MIGRATION_DATABASE_URL!);
  assert.ok(['localhost', '127.0.0.1'].includes(root.hostname));
  const previewUrl = new URL(root);
  previewUrl.pathname = '/' + previewDatabase;
  const owner = `entra:${randomUUID()}:${randomUUID()}`;
  const nonce = randomUUID();
  const previewEnv = {
    ROOTED_ISOLATED_COWRITER_PREVIEW: 'true', ROOTED_PREVIEW_ADMIN_USER_IDS: JSON.stringify([owner]),
    STUDY_COWRITER_V2_ENABLED: 'true', STUDY_COWRITER_V2_OWNER_PREVIEW: 'true', STUDY_COWRITER_V2_CHURCHES: previewChurch,
    ROOTED_ENABLE_DEMO_LOGINS: 'false', RUNTIME_DATABASE_PASSWORD: nonce,
  };
  const previous = Object.fromEntries(Object.keys(previewEnv).map(name => [name, process.env[name]]));
  Object.assign(process.env, previewEnv);
  const admin = new pg.Client({ connectionString: root.href });
  let created = false;
  let createdRole = false;
  try {
    await admin.connect();
    await assert.rejects(migrate(root.href), /dedicated preview database/);
    await assert.rejects(seedCowriterPreview(root.href), /refused the database target/);
    assert.equal((await admin.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [previewRole])).rowCount, 0);
    await admin.query(`CREATE DATABASE ${previewDatabase}`);
    created = true;
    createdRole = true;
    await migrate(previewUrl.href);
    await migrate(previewUrl.href);
    await seedCowriterPreview(previewUrl.href);
    await seedCowriterPreview(previewUrl.href);
    const runtime = new URL(previewUrl);
    runtime.username = previewRole;
    runtime.password = nonce;
    const database = new Database(runtime.href);
    const otherDatabaseUrl = new URL(runtime);
    otherDatabaseUrl.pathname = root.pathname;
    const otherDatabase = new Database(otherDatabaseUrl.href);
    try {
      await assert.rejects(otherDatabase.assertRuntime(), /Unsafe runtime database role or target|permission denied/i);
      const elevated = new pg.Client({ connectionString: previewUrl.href });
      await elevated.connect();
      const session = randomUUID();
      try {
        const count = await elevated.query('SELECT count(*)::int AS total FROM churches');
        assert.equal(count.rows[0].total, 1);
        await elevated.query(`INSERT INTO auth_sessions(token_hash,user_id,display_name,csrf_token,mfa_verified_until)
          VALUES($1,$2,'Owner','preview-csrf',now()+interval '1 hour')`, [createHash('sha256').update(session).digest('hex'), owner]);
      } finally { await elevated.end(); }
      const app = await buildApp({ database, settings: { ...config(), production: true } });
      try {
        const church = `/v1/churches/${previewChurch}`;
        const headers = { cookie: 'gather_session=' + session };
        assert.equal((await app.inject({ method: 'GET', url: church + '/workspace', headers })).statusCode, 200);
        assert.equal((await app.inject({ method: 'GET', url: church + '/workspace' })).statusCode, 401);
        assert.equal((await app.inject({ method: 'GET', url: church + '/cowriter-v2/status', headers })).json().enabled, true);
        assert.equal((await app.inject({ method: 'POST', url: church + '/onboarding/invitations', headers })).statusCode, 404);
      } finally { await app.close(); }
    } finally { await otherDatabase.close(); await database.close(); }
  } finally {
    if (created) await admin.query(`DROP DATABASE ${previewDatabase} WITH (FORCE)`);
    if (createdRole) await admin.query(`DROP ROLE IF EXISTS ${previewRole}`);
    await admin.end();
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
