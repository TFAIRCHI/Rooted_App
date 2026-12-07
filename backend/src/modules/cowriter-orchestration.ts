import { z } from 'zod';
import type { PoolClient } from 'pg';

export const specialistRole = z.enum(['research','theology','curriculum','visual','activities','publishing','calendar','memory']);
export const taskState = z.enum(['queued','running','waiting_for_approval','completed','failed','canceled','partially_completed']);
export const orchestrationTask = z.object({
  id:z.string().min(1).max(100), role:specialistRole, label:z.string().min(1).max(160),
  state:taskState, dependsOn:z.array(z.string().min(1).max(100)).max(30),
  artifactIds:z.array(z.string().max(100)).max(50), errorCode:z.string().max(80).nullable(),
  revision:z.number().int().positive(),
}).strict();
export const orchestrationGraph = z.array(orchestrationTask).max(100);
export type OrchestrationTask = z.infer<typeof orchestrationTask>;
export type OrchestrationGraph = OrchestrationTask[];

export function currentReviewGraph(graph:OrchestrationGraph,mapping:{date:string;contentId:string}[],readiness:{contentId:string;status:string;approvalId:string|null}[]):OrchestrationGraph {
  for(const mapped of mapping){
    const current=readiness.find(item=>item.contentId===mapped.contentId);
    const id=`theology:${mapped.date}`;
    if(!graph.some(task=>task.id===id))continue;
    const approved=!!current?.approvalId&&['approved','scheduled','published'].includes(current.status);
    graph=updateTask(graph,id,approved?'completed':'waiting_for_approval',approved?current!.approvalId!:undefined);
  }
  return graph;
}

export function validateGraph(value:unknown):OrchestrationGraph {
  const graph=orchestrationGraph.parse(value);
  const ids=new Set(graph.map(task=>task.id));
  if(ids.size!==graph.length)throw new Error('Duplicate orchestration task ID');
  const visiting=new Set<string>(),visited=new Set<string>();
  const byId=new Map(graph.map(task=>[task.id,task]));
  function visit(id:string) {
    if(visiting.has(id))throw new Error('Orchestration task dependency cycle');
    if(visited.has(id))return;
    const task=byId.get(id);
    if(!task)throw new Error('Unknown orchestration task dependency');
    visiting.add(id);
    for(const dependency of task.dependsOn)visit(dependency);
    visiting.delete(id);visited.add(id);
  }
  for(const task of graph)visit(task.id);
  return graph;
}

function node(id:string,role:OrchestrationTask['role'],label:string,dependsOn:string[]=[],state:OrchestrationTask['state']='queued'):OrchestrationTask {
  return {id,role,label,state,dependsOn,artifactIds:[],errorCode:null,revision:1};
}

/** The manager selects roles from the requested end state. A role is never shown as completed without a checked artifact. */
export function initialGraph(request:string,sourceRequired=true):OrchestrationGraph {
  request=request.replace(/[’‘]/g,"'");
  const tasks:OrchestrationGraph=[...(sourceRequired?[node('source','research','Check source references and permitted Scripture')]:[]),node('plan','curriculum','Plan study progression',sourceRequired?['source']:[])];
  const excludesVisual=/\b(?:no|without|exclude|skip|avoid|do not(?:\s+\w+){0,2}|don't(?:\s+\w+){0,2})\s+(?:an?\s+|any\s+)?(?:image|picture|artwork|graphic|illustration|visual)\b/i.test(request);
  if(!excludesVisual&&(/\b(?:image|picture|artwork|graphic)\b|\b(?:create|replace|edit|generate|attach|add|include|make)\s+(?:an?\s+|the\s+|something\s+)?(?:illustration|visual)\b/i.test(request)))tasks.push(node('visual','visual','Prepare a study image',['plan']));
  const excludesQuiz=/\b(?:no|without|exclude|skip|avoid|do not(?:\s+\w+){0,2}|don't(?:\s+\w+){0,2})\s+(?:an?\s+|any\s+)?(?:quiz|activity|review questions?)\b/i.test(request);
  const excludesMatching=/\b(?:no|without|exclude|skip|avoid|do not(?:\s+\w+){0,2}|don't(?:\s+\w+){0,2})\s+(?:an?\s+|any\s+)?matching\b/i.test(request);
  if(!excludesMatching&&/\bmatching\b/i.test(request))tasks.push(node('activity','activities','Create a passage-based matching activity',['plan']));
  else if(!excludesQuiz&&(/\b(?:activity|quiz|review questions?)\b/i.test(request)||!excludesMatching&&/\bgame\b/i.test(request)))tasks.push(node('activity','activities','Create a passage-based review quiz',['plan']));
  if(/\b(?:publish|publishing|publication|release)\b/i.test(request))tasks.push(node('publish','publishing','Prepare publication handoff for human review',['plan']));
  return validateGraph(tasks);
}

export function extendGraph(graph:OrchestrationGraph,request:string):OrchestrationGraph {
  const existing=new Set(graph.map(task=>task.id));
  return validateGraph([...graph,...initialGraph(request,false).filter(task=>task.id!=='plan'&&!existing.has(task.id))]);
}

export function plannedGraph(graph:OrchestrationGraph,dates:string[]):OrchestrationGraph {
  const selected=new Set(dates);
  const next=graph.filter(task=>!task.id.startsWith('draft:')&&!task.id.startsWith('memory:')&&!task.id.startsWith('theology:')||selected.has(task.id.slice(task.id.indexOf(':')+1)));
  const existing=new Set(next.map(task=>task.id));
  if(!existing.has('calendar'))next.push(node('calendar','calendar','Check dates and church-local time',['plan']));
  for(const date of dates){
    if(existing.has(`draft:${date}`))continue;
    next.push(node(`draft:${date}`,'curriculum',`Write draft for ${date}`,['plan','calendar']));
    next.push(node(`memory:${date}`,'memory',`Verify KJV reading for ${date}`,[`draft:${date}`]));
    next.push(node(`theology:${date}`,'theology',`Scripture checks and pastoral review for ${date}`,[`memory:${date}`]));
  }
  return validateGraph(next);
}

export function readyToRun(graph:OrchestrationGraph,id:string):boolean {
  const task=graph.find(item=>item.id===id);
  return !!task && task.dependsOn.every(dependency=>graph.find(item=>item.id===dependency)?.state==='completed');
}

export function markOpenTasks(graph:OrchestrationGraph,state:'canceled'|'failed',errorCode:string):OrchestrationGraph {
  return validateGraph(graph.map(task=>task.state==='running'||state==='canceled'&&task.state==='queued'?{...task,state,errorCode,revision:task.revision+1}:task));
}

export function requeueFailedTasks(graph:OrchestrationGraph):OrchestrationGraph {
  return validateGraph(graph.map(task=>task.state==='failed'&&task.errorCode!=='capability_unavailable'?{...task,state:'queued' as const,errorCode:null,revision:task.revision+1}:task));
}

export function updateTask(graph:OrchestrationGraph,id:string,state:OrchestrationTask['state'],artifactId?:string,errorCode?:string):OrchestrationGraph {
  const previous=graph.find(task=>task.id===id);
  if(!previous)return graph;
  if(state==='completed' && !artifactId)throw new Error('Completed specialist task requires a verifiable artifact');
  if(state==='completed' && !readyToRun(graph,id))throw new Error('Specialist task dependencies are incomplete');
  const next=graph.map(task=>task.id===id?{
    ...task,state,artifactIds:artifactId?[...new Set([...task.artifactIds,artifactId])]:task.artifactIds,
    errorCode:errorCode??null,revision:task.revision+1,
  }:task);
  return validateGraph(next);
}

export async function saveGraph(client:PoolClient,churchId:string,runId:string,graph:OrchestrationGraph) {
  await client.query('UPDATE study_workflows SET orchestration=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(validateGraph(graph))]);
}
