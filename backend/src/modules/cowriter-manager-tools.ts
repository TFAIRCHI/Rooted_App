import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import { requireCapability, type Membership } from '../infrastructure/database.js';
import { aggregateDto, loadAggregate } from './editorial.js';
import type { ProposedManagerPlan } from './cowriter-manager-plan.js';

export async function executeManagerRead(client:PoolClient,member:Membership,churchId:string,plan:ProposedManagerPlan,taskId:string){
  requireCapability(member,'workspace:read');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task,422,'manager_task_missing','The proposed manager task is unavailable');
  if(task.action==='read_source'){
    requireCapability(member,'ai:use');
    demand(task.targetId,422,'source_required','Choose a reviewed source');
    const row=(await client.query('SELECT s.id,s.run_id,s.text,s.sha256,s.allowed_references FROM study_workflow_sources s JOIN study_workflows w ON w.church_id=s.church_id AND w.id=s.run_id WHERE s.church_id=$1 AND s.id=$2 AND w.source_id=s.id AND w.state<>\'erased\' AND w.expires_at>now()',[churchId,task.targetId])).rows[0];
    demand(row,404,'source_unavailable','Reviewed source unavailable');
    return {action:task.action,artifactId:row.id,runId:row.run_id,sha256:row.sha256,text:row.text,allowedReferences:row.allowed_references};
  }
  if(task.action==='read_study'){
    demand(task.targetId,422,'study_required','Choose a study');
    const aggregate=await loadAggregate(client,churchId,task.targetId,'content');
    const study=await aggregateDto(client,aggregate);
    return {action:task.action,artifactId:study.headRevisionId,study};
  }
  demand(false,422,'manager_tool_unavailable','This manager read action is not available');
}
