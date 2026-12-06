import { setTimeout } from 'node:timers/promises';
import { Database } from '../infrastructure/database.js';
import { config } from '../infrastructure/config.js';
import { runLocalWork } from './publication.js';
import { runProviderWork } from '../api/provider-routes.js';
import { runStudyWorkflows } from '../modules/study-workflows.js';
import { runStudyImageTasks, runStudyImageBlobCleanup } from '../modules/study-image-tasks.js';
import {runVideoSourceWork} from './video-source-worker.js';
import { assertPreviewEnvironment, isolatedCowriterPreview } from '../infrastructure/cowriter-preview.js';

const settings=config();
assertPreviewEnvironment(settings.production);
const preview=isolatedCowriterPreview();
const database=new Database(settings.databaseUrl);
await database.assertRuntime();
let stopping=false;
let nextConversationCleanup=0;
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{stopping=true;});
const videoWork=(async()=>{
  while(!stopping){
    try{await runVideoSourceWork(database);}catch(error){console.error('Video worker iteration failed',error instanceof Error?error.name:'unknown');}
    if(!stopping)await setTimeout(5000);
  }
})();
while(!stopping) {
  try {
    if (Date.now() >= nextConversationCleanup) {
      nextConversationCleanup = Date.now() + 60_000;
      const { rows: [schema] } = await database.pool.query("SELECT to_regprocedure('cowriter_v2_expire()') AS available");
      if (schema.available) await database.pool.query('SELECT cowriter_v2_expire()');
    }
    if (!preview) {
      await runLocalWork(database);
      await runProviderWork(database,settings);
      await runStudyImageBlobCleanup(database);
      await runStudyImageTasks(database);
    }
    await runStudyWorkflows(database);
  }catch(error){console.error('Worker iteration failed',error instanceof Error?error.name:'unknown');}
  await setTimeout(1000);
}
await videoWork;
await database.close();
