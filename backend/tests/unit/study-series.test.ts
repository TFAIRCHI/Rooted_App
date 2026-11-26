import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anchorStudyPlan, requestsStudySeries, studyVisualPrompt } from '../../src/modules/study-series.js';
import type { WorkflowPlan } from '../../contracts/study-workflow.js';

const plan={weekStart:'2026-11-01',days:[2,4,6].map(day=>({date:`2026-11-0${day}`,title:`Section ${day}`,objective:'Remember the sermon',theme:'Trust',references:['John 6:68']}))} as WorkflowPlan;
test('explicit series start preserves three distinct sections on November 16, 18 and 20',()=>{
  const request='Create a 3 day study with the first day Monday November 16th. Make these every other day.';
  const result=anchorStudyPlan(plan,'2026-11-16',request);
  assert.equal(requestsStudySeries(request),true);
  assert.equal(result.weekStart,'2026-11-15');
  assert.deepEqual(result.days.map(day=>day.date),['2026-11-16','2026-11-18','2026-11-20']);
  assert.deepEqual(result.days.map(day=>day.title),plan.days.map(day=>day.title));
  assert.equal(anchorStudyPlan(plan,'2026-11-16','Create a study for November 16').days.length,1);
});
test('consecutive series dates cross months without losing days',()=>{
  assert.deepEqual(anchorStudyPlan(plan,'2026-11-30','Create three consecutive day studies').days.map(day=>day.date),['2026-11-30','2026-12-01','2026-12-02']);
});
test('visual prompts describe only one study and prohibit infographic layouts',()=>{
  const prompt=studyVisualPrompt(plan.days[1]!);
  assert.match(prompt,/Section 4/);
  assert.doesNotMatch(prompt,/Section 2|Section 6/);
  assert.match(prompt,/no text/);
  assert.match(prompt,/infographic/);
});
