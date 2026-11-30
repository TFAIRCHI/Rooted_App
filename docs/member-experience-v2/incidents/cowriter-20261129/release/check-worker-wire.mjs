import { validateCompleteDay } from '/app/backend/dist/src/integrations/study-workflow.js';
const sourceId='30000000-0000-4000-8000-000000000001',date='2026-11-30';
const content={schemaVersion:1,title:'Synthetic compatibility check',references:['John 6:68'],body:'Synthetic devotional explanation grounded in the outline.',reflection:'Where do you feel uncertain?',discussionQuestion:'How can trust and questions coexist?',application:'Name one question and speak with a trusted friend.',outboundPreview:'Explore trust with honest questions.',audience:null,distribution:null,blocks:null,quiz:null,matching:null};
const day={date,content,evidence:['title','references','body','reflection','discussionQuestion','application','outboundPreview'].map(field=>({field,sourceId,spanId:'outline'})),warnings:[]};
try{validateCompleteDay(day,date,sourceId,['John 6:68']);console.log(JSON.stringify({validNullableWireAccepted:true,providerCalls:0,persistenceWrites:0}));}
catch(error){console.log(JSON.stringify({validNullableWireAccepted:false,errorType:error.name,paths:error.issues?.map(issue=>issue.path.join('.')),providerCalls:0,persistenceWrites:0}));process.exitCode=1;}
