import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {prepareMigrations} from '../../scripts/prepare-migrations.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function fixture(action){
  const root=await mkdtemp(join(tmpdir(),'rooted-migration-package-'));
  try{
    const first=Buffer.from('SELECT 1;\r\n'),second=Buffer.from('SELECT 2;\n');
    await writeFile(join(root,'001_first.sql'),first);await writeFile(join(root,'002_second.sql'),second);
    const manifest={version:1,algorithm:'sha256',migrations:[
      {name:'001_first.sql',sha256:hash(Buffer.from('SELECT 1;\n')),status:'applied-production'},
      {name:'002_second.sql',sha256:hash(Buffer.from('SELECT 2;\r\n')),status:'pending-candidate'},
    ]};
    await action(root,manifest,first,second);
  }finally{
    const checked=resolve(root);
    assert.equal(dirname(checked),resolve(tmpdir()));
    assert.ok(basename(checked).startsWith('rooted-migration-package-'));
    await rm(checked,{recursive:true,force:true});
  }
}

test('migration inspection recognizes exact frozen LF/CRLF bytes without mutating sources',async()=>{
  await fixture(async(directory,manifest,first,second)=>{
    const plan=await prepareMigrations({directory,manifest});
    assert.deepEqual(plan.map(p=>p.conversion),['LF','CRLF']);
    assert.deepEqual(plan.map(p=>hash(p.bytes)),manifest.migrations.map(p=>p.sha256));
    assert.deepEqual(await readFile(join(directory,'001_first.sql')),first);
    assert.deepEqual(await readFile(join(directory,'002_second.sql')),second);
    await writeFile(join(directory,'001_first.sql'),plan[0].bytes);
    await writeFile(join(directory,'002_second.sql'),plan[1].bytes);
    assert.deepEqual((await prepareMigrations({directory,manifest})).map(p=>p.conversion),['unchanged','unchanged']);
  });
});

test('migration guard rejects semantic changes and incomplete or unsafe manifest coverage',async()=>{
  await fixture(async(directory,manifest)=>{
    await writeFile(join(directory,'001_first.sql'),'SELECT 99;\n');
    await assert.rejects(prepareMigrations({directory,manifest}),/Unapproved migration bytes/);
    assert.equal(await readFile(join(directory,'001_first.sql'),'utf8'),'SELECT 99;\n');
    await assert.rejects(prepareMigrations({directory,manifest:{...manifest,migrations:[{...manifest.migrations[0],name:'../001_first.sql'}]}}),/Invalid/);
    await writeFile(join(directory,'003_unlisted.sql'),'SELECT 3;');
    await assert.rejects(prepareMigrations({directory,manifest}),/Unknown migration/);
    await unlink(join(directory,'003_unlisted.sql'));await unlink(join(directory,'002_second.sql'));
    await assert.rejects(prepareMigrations({directory,manifest}),/Missing migration/);
  });
});

test('migration verifier has no CLI write mode, including a spoofed build environment',()=>{
  const script=fileURLToPath(new URL('../../scripts/prepare-migrations.mjs',import.meta.url));
  const result=spawnSync(process.execPath,[script,'--write-docker-build'],{env:{...process.env,ROOTED_CONTAINER_BUILD:'true'},encoding:'utf8',windowsHide:true});
  assert.equal(result.status,1);assert.match(result.stderr,/never writes migration files/);
});
