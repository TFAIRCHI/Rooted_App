const crypto=require('crypto');
(async()=>{const ids=[...new Set(JSON.parse(process.env.ROOTED_PREVIEW_ADMIN_USER_IDS||'[]'))].sort();const r=await fetch('http://127.0.0.1:4000/health/ready');console.log('G02_RUNTIME '+JSON.stringify({readinessStatus:r.status,readiness:await r.json(),flag:process.env.ROOTED_MEMBER_V2_ENABLED||'missing-default-false',previewGrantCount:ids.length,previewGrantFingerprint:crypto.createHash('sha256').update(ids.join(',')).digest('hex').slice(0,16)}));})().catch(()=>{console.error('G02_RUNTIME failed');process.exit(1)});

