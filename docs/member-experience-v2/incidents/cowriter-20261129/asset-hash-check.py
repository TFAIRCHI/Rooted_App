"""Read only exact deployed scripture asset hashes; no asset text is printed."""
import base64
import pathlib
import subprocess
import zlib

AZ = r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
CODE = """const fs=require('fs'),crypto=require('crypto');const p='/app/backend/dist/scripture/kjv-1769-vpl.txt';const raw=fs.readFileSync(p);const canon=Buffer.from(raw.toString('utf8').replace(/\\r\\n/g,'\\n'),'utf8');const hash=x=>crypto.createHash('sha256').update(x).digest('hex');console.log(JSON.stringify({path:p,rawSha256:hash(raw),canonicalLfSha256:hash(canon)}));"""
encoded = base64.b64encode(zlib.compress(CODE.encode())).decode()
command = 'node -e "eval(require(\'zlib\').inflateSync(Buffer.from(\'' + encoded + '\',\'base64\')).toString())"'
for name in ['rooted-api', 'rooted-worker']:
    print('APP=' + name, flush=True)
    result = subprocess.run([AZ, '-m', 'azure.cli', 'containerapp', 'exec', '-n', name, '-g', 'rooted_study_app', '--command', command])
    print('EXIT=' + str(result.returncode), flush=True)
    if result.returncode:
        raise SystemExit(result.returncode)
