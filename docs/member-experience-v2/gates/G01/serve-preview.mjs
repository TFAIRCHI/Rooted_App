import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
const gate=createServer((req,res)=>{const allowed=req.url==='/v1/admin/design-preview'&&req.headers.cookie?.includes('gather_session=g01-local-qa');res.writeHead(allowed?200:401,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(allowed?{version:'g01-preview-1',demo:true}:{code:'unauthenticated'}));});
gate.listen(4721,'127.0.0.1');
const next=process.env.PREVIEW_QA_MODE==='gate'?null:spawn(process.execPath,['node_modules/next/dist/bin/next',process.env.PREVIEW_QA_MODE==='production'?'start':'dev','frontend','--hostname','127.0.0.1','--port','3312'],{env:{...process.env,BACKEND_URL:'http://127.0.0.1:4721',NEXT_TELEMETRY_DISABLED:'1'},stdio:'inherit'});
function stop(){next?.kill();gate.close(()=>process.exit());}
process.on('SIGINT',stop);process.on('SIGTERM',stop);process.stdin.on('data',data=>{if(data.toString().includes('stop'))stop();});
console.log('Synthetic QA gate only; local gallery http://127.0.0.1:3312/admin/design-preview. No production session or provider calls.');
