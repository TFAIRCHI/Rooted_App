const fs=require('fs'),crypto=require('crypto');
const paths=['modules/study-workflows.js','integrations/study-workflow.js','integrations/workflow-runtime.js','integrations/ai.js','integrations/kjv.js','workers/worker.js','testing/workflow-model.js'];
const hashes=Object.fromEntries(paths.map(p=>[p,fs.existsSync('./dist/src/'+p)?crypto.createHash('sha256').update(fs.readFileSync('./dist/src/'+p)).digest('hex'):null]));
hashes.kjvAsset=crypto.createHash('sha256').update(fs.readFileSync('./dist/scripture/kjv-1769-vpl.txt')).digest('hex');
console.log(JSON.stringify(hashes));
