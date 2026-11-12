import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendGraph, initialGraph, plannedGraph, readyToRun, updateTask, validateGraph } from '../../src/modules/cowriter-orchestration.js';

test('manager chooses only relevant specialists and respects verified dependencies',()=>{
  const simple=initialGraph('Build six studies from John 6:68');
  assert.deepEqual(simple.map(task=>task.role),['research','curriculum']);
  assert.equal(readyToRun(simple,'plan'),false);
  const grounded=updateTask(simple,'source','completed','reviewed-source-id');
  assert.equal(readyToRun(grounded,'plan'),true);
  assert.throws(()=>updateTask(grounded,'plan','completed'));
  assert.throws(()=>updateTask(simple,'plan','completed','invented-plan'));
  const planned=plannedGraph(updateTask(grounded,'plan','completed','plan-revision-id'),['2026-11-09','2026-11-11']);
  assert.equal(readyToRun(planned,'draft:2026-11-09'),false);
  const dated=updateTask(planned,'calendar','completed','date-check-hash');
  assert.equal(readyToRun(dated,'draft:2026-11-09'),true);
  assert.equal(readyToRun(dated,'memory:2026-11-09'),false);
  const written=updateTask(dated,'draft:2026-11-09','completed','draft-revision-id');
  assert.equal(readyToRun(written,'memory:2026-11-09'),true);
  const revised=plannedGraph(written,['2026-11-09','2026-11-13']);
  assert.equal(revised.some(task=>task.id==='draft:2026-11-11'),false);
  assert.equal(revised.find(task=>task.id==='draft:2026-11-09')?.artifactIds[0],'draft-revision-id');
});

test('manager rejects duplicate, dangling and cyclic dependencies',()=>{
  const graph=initialGraph('Build studies');
  assert.throws(()=>validateGraph([...graph,graph[0]]));
  assert.throws(()=>validateGraph(graph.map(task=>task.id==='plan'?{...task,dependsOn:['missing']}:task)));
  assert.throws(()=>validateGraph(graph.map(task=>task.id==='source'?{...task,dependsOn:['plan']}:task)));
});

test('requested unavailable capabilities remain explicit and unverified',()=>{
  const graph=initialGraph('Replace the illustration and create a quiz before publishing');
  assert.deepEqual(graph.filter(task=>task.state==='failed').map(task=>task.role),['visual']);
  assert.equal(graph.find(task=>task.role==='activities')?.state,'queued');
  assert.equal(graph.find(task=>task.role==='publishing')?.state,'queued');
  assert.deepEqual(initialGraph('Ask about the saved study',false).map(task=>task.role),['curriculum']);
  const added=extendGraph(initialGraph('Build a study'),'Also create a quiz');
  assert.equal(added.find(task=>task.id==='activity')?.state,'queued');
  assert.equal(extendGraph(added,'Make another quiz').filter(task=>task.id==='activity').length,1);
  assert.equal(initialGraph('Make a matching game').find(task=>task.id==='activity')?.state,'queued');
  assert.match(initialGraph('Make a matching game').find(task=>task.id==='activity')?.label??'',/matching/);
  assert.equal(initialGraph('Build a study without a quiz').some(task=>task.id==='activity'),false);
  assert.equal(initialGraph('Build a study with no matching game').some(task=>task.id==='activity'),false);
  assert.equal(initialGraph('Build a study with no illustration').some(task=>task.id==='visual'),false);
});
