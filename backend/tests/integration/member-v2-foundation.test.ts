import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';
import { migrate } from '../../src/infrastructure/migrate.js';
import { Database } from '../../src/infrastructure/database.js';
import { disabledMemberV2Configuration, memberV2ConfigurationEtag, readMemberV2ConfigurationDraft, saveMemberV2ConfigurationDraft } from '../../src/modules/member-v2-configuration.js';

test('G02 isolated 048 upgrade, recovery, reapply, capability isolation, immutable history and concurrent exact versions', async () => {
  const configured = process.env.TEST_MIGRATION_DATABASE_URL;
  assert.ok(configured, 'TEST_MIGRATION_DATABASE_URL is required; real PostgreSQL cannot be skipped');
  const connection = new URL(configured);
  assert.ok(['127.0.0.1', 'localhost'].includes(connection.hostname));
  assert.match(connection.pathname, /^\/(gather_test|gather_ci_test)$/);
  // Reuse the migrator's runtime-role bootstrap before historical SQL references that role.
  // The explicitly guarded base is itself in ORCH's disposable local test cluster.
  await migrate(configured);
  const databaseName = `gather_member_v2_${randomUUID().replaceAll('-', '')}`;
  const root = new pg.Client({ connectionString: configured });
  let admin: pg.Client | undefined;
  let runtime: Database | undefined;
  let created = false;
  await root.connect();
  try {
    await root.query(`CREATE DATABASE "${databaseName}"`); created = true;
    connection.pathname = `/${databaseName}`;
    admin = new pg.Client({ connectionString: connection.href }); await admin.connect();
    await admin.query('CREATE TABLE schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now(), checksum text)');
    const directory = new URL('../../migrations/', import.meta.url);
    for (const name of (await readdir(directory)).filter(name => name.endsWith('.sql') && name < '049').sort()) {
      const sql = await readFile(new URL(name, directory), 'utf8');
      await admin.query(sql);
      await admin.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [name, createHash('sha256').update(sql).digest('hex')]);
    }
    const churches = [randomUUID(), randomUUID()];
    const labels = ['admin', 'contributor', 'approver', 'publisher', 'moderator', 'member', 'configurator'];
    for (const [index, churchId] of churches.entries()) {
      await admin.query("INSERT INTO churches(id,slug,name,time_zone) VALUES($1,$2,'Synthetic foundation tenant',$3)", [churchId, `foundation-${index}`, index === 0 ? 'America/New_York' : 'Pacific/Auckland']);
      for (const label of labels) await admin.query('INSERT INTO memberships(church_id,user_id,display_name,capabilities) VALUES($1,$2,$2,$3)', [churchId, label, label === 'configurator' ? ['member-v2:configure', 'custom:preserve'] : [`legacy:${label}`, 'custom:preserve']]);
    }
    const oldMemberships = (await admin.query('SELECT church_id,user_id,capabilities FROM memberships ORDER BY church_id,user_id')).rows;
    const oldChurches = (await admin.query('SELECT id,name,time_zone FROM churches ORDER BY id')).rows;
    // Candidate fails after its first CREATE TABLE: its own transaction must leave no partial revision table/marker.
    await admin.query('CREATE TABLE member_experience_configuration(obstruction boolean)');
    await assert.rejects(migrate(connection.href), { code: '42P07' });
    assert.equal((await admin.query("SELECT to_regclass('public.member_experience_config_revisions') AS relation")).rows[0].relation, null);
    assert.equal((await admin.query("SELECT 1 FROM schema_migrations WHERE name='049_member_v2_foundation.sql'")).rowCount, 0);
    assert.deepEqual((await admin.query('SELECT church_id,user_id,capabilities FROM memberships ORDER BY church_id,user_id')).rows, oldMemberships);
    await admin.query('DROP TABLE member_experience_configuration');
    await migrate(connection.href);
    assert.deepEqual((await admin.query('SELECT church_id,user_id,capabilities FROM memberships ORDER BY church_id,user_id')).rows, oldMemberships);
    assert.deepEqual((await admin.query('SELECT id,name,time_zone FROM churches ORDER BY id')).rows, oldChurches);
    const migrationRows = (await admin.query('SELECT name,checksum,applied_at FROM schema_migrations ORDER BY name')).rows;
    await migrate(connection.href);
    assert.deepEqual((await admin.query('SELECT name,checksum,applied_at FROM schema_migrations ORDER BY name')).rows, migrationRows);
    const runtimeUrl = new URL(connection); runtimeUrl.username = 'gather_runtime'; runtimeUrl.password = process.env.RUNTIME_DATABASE_PASSWORD!;
    runtime = new Database(runtimeUrl.href); await runtime.assertRuntime();
    const db = runtime;
    const churchA = churches[0]!; const churchB = churches[1]!;
    for (const label of labels.filter(label => label !== 'configurator')) {
      await assert.rejects(db.transaction(churchA, label, (client, member) => readMemberV2ConfigurationDraft(client, churchA, member)), { statusCode: 403 });
      await assert.rejects(db.transaction(churchA, label, (client, member) => saveMemberV2ConfigurationDraft(client, churchA, member, disabledMemberV2Configuration(), memberV2ConfigurationEtag(churchA, 0))), { statusCode: 403 });
    }
    await assert.rejects(db.transaction(churchA, 'configurator', (client, member) => readMemberV2ConfigurationDraft(client, churchA, member), { userId: 'configurator', displayName: 'Synthetic', csrfToken: 'test', privileged: false }), { statusCode: 403 });
    const save = (churchId: string, version: number) => db.transaction(churchId, 'configurator', (client, member) => saveMemberV2ConfigurationDraft(client, churchId, member, disabledMemberV2Configuration(), memberV2ConfigurationEtag(churchId, version)));
    const a = await save(churchA.toUpperCase(), 0); const b = await save(churchB, 0);
    const canonicalRead = await db.transaction(churchA, 'configurator', (client, member) => readMemberV2ConfigurationDraft(client, churchA, member));
    assert.equal(canonicalRead.hash, a.hash);
    assert.equal(canonicalRead.etag, a.etag);
    assert.equal(a.etag, memberV2ConfigurationEtag(churchA, 1));
    await assert.rejects(db.transaction(churchA, 'configurator', client => client.query('INSERT INTO member_experience_configuration(church_id,version,draft_revision_id) VALUES($1,999,$2)', [churchA, a.revisionId])), { code: '23000' });
    await db.transaction(churchA, 'member', async client => {
      assert.equal((await client.query('SELECT * FROM member_experience_configuration')).rowCount, 0);
      assert.equal((await client.query('SELECT * FROM member_experience_config_revisions')).rowCount, 0);
    });
    await db.transaction(churchA, 'configurator', async client => {
      assert.equal((await client.query('SELECT * FROM member_experience_configuration WHERE church_id=$1', [churchB])).rowCount, 0);
      assert.equal((await client.query('SELECT * FROM member_experience_config_revisions WHERE church_id=$1', [churchB])).rowCount, 0);
    });
    await assert.rejects(db.transaction(churchA, 'member', client => client.query("INSERT INTO member_experience_config_revisions(church_id,id,number,schema_version,author_id,payload,canonical_bytes,hash) VALUES($1,$2,2,1,'member','{}','{}',$3)", [churchB, randomUUID(), 'a'.repeat(64)])), { code: '42501' });
    await assert.rejects(db.transaction(churchA, 'configurator', client => client.query('UPDATE member_experience_configuration SET version=2,draft_revision_id=$2 WHERE church_id=$1', [churchA, b.revisionId])), { code: '23503' });
    await assert.rejects(db.transaction(churchA, 'configurator', client => client.query('UPDATE member_experience_configuration SET church_id=$2,version=2 WHERE church_id=$1', [churchA, churchB])), { code: '23000' });
    for (const operation of ['UPDATE member_experience_config_revisions SET number=number+1', 'DELETE FROM member_experience_config_revisions']) {
      await assert.rejects(db.transaction(churchA, 'configurator', client => client.query(operation)), { code: '42501' });
      // Privileged migration connection still encounters immutable triggers after blanket grants.
      await assert.rejects(admin.query(`${operation} WHERE church_id=$1`, [churchA]), { code: '23000' });
    }
    await assert.rejects(db.transaction(churchA, 'configurator', client => client.query('DELETE FROM member_experience_configuration WHERE church_id=$1', [churchA])), { code: '23000' });
    await assert.rejects(db.transaction(churchA, 'configurator', client => client.query('UPDATE member_experience_configuration SET published_revision_id=$2,version=2 WHERE church_id=$1', [churchA, a.revisionId])));
    await assert.rejects(save(churchA, 0), { statusCode: 412 });
    const concurrent = await Promise.allSettled([save(churchA.toUpperCase(), 1), save(churchA, 1)]);
    assert.equal(concurrent.filter(result => result.status === 'fulfilled').length, 1);
    const rejected = concurrent.find(result => result.status === 'rejected'); assert.ok(rejected?.status === 'rejected'); assert.equal(rejected.reason.statusCode, 412);
    const finalRead = await db.transaction(churchA, 'configurator', (client, member) => readMemberV2ConfigurationDraft(client, churchA, member));
    assert.equal(finalRead.version, 2);
    assert.equal((await admin.query('SELECT count(*)::int AS count FROM member_experience_config_revisions WHERE church_id=$1', [churchA])).rows[0].count, 2);
    assert.equal((await admin.query("SELECT count(*)::int AS count FROM audit WHERE church_id=$1 AND action='member-v2.configuration-drafted'", [churchA])).rows[0].count, 2);
    const forced = (await admin.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname IN ('member_experience_configuration','member_experience_config_revisions')")).rows;
    assert.equal(forced.length, 2); assert.ok(forced.every(row => row.relrowsecurity && row.relforcerowsecurity));
  } finally {
    if (runtime) await runtime.close();
    if (admin) await admin.end();
    if (created) await root.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
    await root.end();
  }
});
