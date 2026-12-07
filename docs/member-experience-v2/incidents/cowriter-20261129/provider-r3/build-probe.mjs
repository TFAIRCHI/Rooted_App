import {writeFile} from 'node:fs/promises';
import {prepareWorkflowRequest} from '../../../../../backend/src/integrations/study-workflow.ts';
const prepared=prepareWorkflowRequest({kind:'day',task:'Write a synthetic verification study. No church records or real sermon are supplied.',sourceId:'30000000-0000-4000-8000-000000000001',sourceText:'Synthetic fixture: John 15:11. Consider the difference between momentary happiness and lasting joy.',allowedReferences:['John 15:11'],profile:'Synthetic technical verification only.',timeZone:'America/New_York',referenceSunday:'2026-11-29',plan:null,date:'2026-11-30',history:[]});
const body={model:'__existing_configured_deployment__',store:false,instructions:prepared.instructions,input:[{role:'user',content:[{type:'input_text',text:JSON.stringify(prepared.input)}]}],tools:[],reasoning:{effort:'none'},max_output_tokens:32,text:{format:{type:'json_schema',name:'complete_study_day',strict:true,schema:prepared.schema}}};
const name=process.argv[2];if(!['initial','fixed'].includes(name))throw new Error('Use a named bounded probe');
const text=JSON.stringify(body);if(Buffer.byteLength(text)>25000)throw new Error('Probe exceeds fixed byte budget');
await writeFile(new URL(`./${name}-request.json`,import.meta.url),text);
console.log(JSON.stringify({probe:name,bytes:Buffer.byteLength(text),maxOutputTokens:32,synthetic:true}));
