import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const target=new URL('../dist/migrations/',import.meta.url);
await mkdir(target,{recursive:true});
const source=new URL('../migrations/',import.meta.url);
for (const name of (await readdir(source)).filter(name=>name.endsWith('.sql'))) {
  const sql=await readFile(new URL(name,source),'utf8');
  await writeFile(new URL(name,target),sql.replace(/\r\n/g,'\n'));
}
const scriptureSource=new URL('../scripture/',import.meta.url);
const scriptureTarget=new URL('../dist/scripture/',import.meta.url);
await mkdir(scriptureTarget,{recursive:true});
for(const name of (await readdir(scriptureSource)).filter(name=>name.endsWith('.txt'))){
  let bytes=await readFile(new URL(name,scriptureSource));
  if(name==='kjv-1769-vpl.txt'){
    // Git checkouts can use CRLF. Restore only those byte pairs, then require
    // the exact approved corpus digest also enforced by the runtime resolver.
    bytes=Buffer.from(bytes.toString('latin1').replace(/\r\n/g,'\n'),'latin1');
    if(createHash('sha256').update(bytes).digest('hex')!=='7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e'){
      throw new Error('KJV corpus digest mismatch during asset packaging');
    }
  }
  await writeFile(new URL(name,scriptureTarget),bytes);
}
