import { setTimeout } from 'node:timers/promises';
import { Database } from '../infrastructure/database.js';
import { config } from '../infrastructure/config.js';
import { runLocalWork } from './publication.js';
import { runProviderWork } from '../api/provider-routes.js';
import { runStudyWorkflows } from '../modules/study-workflows.js';
import { runStudyImageTasks, runStudyImageBlobCleanup } from '../modules/study-image-tasks.js';
import {runVideoSourceWork} from './video-source-worker.js';

const database=new Database(config().databaseUrl);
await database.assertRuntime();
let stopping=false;
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{stopping=true;});
const videoWork=(async()=>{
  while(!stopping){
    try{await runVideoSourceWork(database);}catch(error){console.error('Video worker iteration failed',error instanceof Error?error.name:'unknown');}
    if(!stopping)await setTimeout(5000);
  }
})();
while(!stopping) {
  try {await runLocalWork(database);await runProviderWork(database,config());await runStudyWorkflows(database);await runStudyImageBlobCleanup(database);await runStudyImageTasks(database);}catch(error){console.error('Worker iteration failed',error instanceof Error?error.name:'unknown');}
  await setTimeout(1000);
}
await videoWork;
await database.close();
