import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { spawnSync } from 'node:child_process';

const expected='7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e';
const script=await readFile(new URL('../../scripts/copy-assets.mjs',import.meta.url));
const lf=(await readFile(new URL('../../scripture/kjv-1769-vpl.txt',import.meta.url),'utf8')).replace(/\r\n/g,'\n');

for(const [label,text,valid] of [
  ['LF checkout',lf,true],
  ['Windows CRLF checkout',lf.replace(/\n/g,'\r\n'),true],
  ['changed Scripture text',lf.replace('In the beginning','Changed words'),false],
]){
  test(`production asset copier preserves integrity for ${label}`,async t=>{
    const root=await mkdtemp(join(tmpdir(),'rooted-scripture-package-'));
    t.after(async()=>{
      const target=await realpath(root);
      assert.equal(dirname(target),await realpath(tmpdir()));
      assert.match(basename(target),/^rooted-scripture-package-/);
      await rm(target,{recursive:true,force:true});
    });
    for(const path of ['scripts','migrations','scripture'])await mkdir(join(root,path));
    await writeFile(join(root,'scripts','copy-assets.mjs'),script);
    await writeFile(join(root,'migrations','001_fixture.sql'),'SELECT 1;\r\n');
    await writeFile(join(root,'scripture','kjv-1769-vpl.txt'),text);
    const result=spawnSync(process.execPath,[join(root,'scripts','copy-assets.mjs')],{encoding:'utf8'});
    if(valid){
      assert.equal(result.status,0,result.stderr);
      const packed=await readFile(join(root,'dist','scripture','kjv-1769-vpl.txt'));
      assert.equal(createHash('sha256').update(packed).digest('hex'),expected);
      assert.equal(packed.includes(Buffer.from('\r\n')),false);
      assert.equal(await readFile(join(root,'dist','migrations','001_fixture.sql'),'utf8'),'SELECT 1;\n');
    }else{
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/KJV corpus digest mismatch during asset packaging/);
      await assert.rejects(readFile(join(root,'dist','scripture','kjv-1769-vpl.txt')),{code:'ENOENT'});
    }
  });
}
