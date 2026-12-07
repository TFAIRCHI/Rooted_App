import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import sharp from 'sharp';
import { z } from 'zod';
import { intelligenceTaskWorker, queueIntelligenceTask } from '../../src/modules/intelligence-tasks.js';
import { buildApp } from '../../src/app.js';
import { config } from '../../src/infrastructure/config.js';
import { Database } from '../../src/infrastructure/database.js';
import { migrate } from '../../src/infrastructure/migrate.js';
import { seed, graceId, riversideId } from '../../src/infrastructure/seed.js';
import { createContent, loadAggregate } from '../../src/modules/editorial.js';
import type { DecisionModel } from '../../src/modules/cowriter-v2-orchestrator.js';
import { runStudyWorkflows, type WorkflowRuntime } from '../../src/modules/study-workflows.js';
import { sourceReferences } from '../../src/integrations/study-workflow.js';
import { workflowFixtureFetch } from '../../src/testing/workflow-model.js';
import type { StudyContent } from '../../src/modules/cowriter-video-evidence.js';
import { conversationalSections } from '../../src/modules/cowriter-v2-revision.js';
import { saveRevision } from '../../src/modules/save-revision.js';
import { CowriterAdapter } from '../../src/integrations/cowriter.js';

test('Scripture extraction keeps a numeric scanned-page heading separate from the next line', () => {
  assert.deepEqual(sourceReferences('Synthetic Study Notes page 1\nJohn 6:68\n1 John 4:8'), ['John 6:68', '1 John 4:8']);
});

test('canonical Co-Writer on restricted PostgreSQL', async t => {
  const template = new URL(process.env.TEST_MIGRATION_DATABASE_URL!);
  assert.ok(['127.0.0.1', 'localhost'].includes(template.hostname));
  const root = new pg.Client({ connectionString: template.href });
  await root.connect();
  const name = 'gather_cowriter_v2_' + randomUUID().replaceAll('-', '');
  await root.query(`CREATE DATABASE ${name}`);
  template.pathname = '/' + name;

  await migrate(template.href);
  await seed(template.href);
  const admin = new pg.Client({ connectionString: template.href });
  await admin.connect();
  const runtime = new URL(template.href);
  runtime.username = 'gather_runtime';
  runtime.password = process.env.RUNTIME_DATABASE_PASSWORD!;
  const database = new Database(runtime.href);
  t.after(async () => { await admin.end(); await database.close(); await root.query(`DROP DATABASE ${name} WITH (FORCE)`); await root.end(); });
  const actor = 'contributor';
  const groupId = randomUUID();
  const ministryId = randomUUID();
  const personId = randomUUID();
  await admin.query('INSERT INTO ministries(church_id,id,name) VALUES($1,$2,$3)', [graceId, ministryId, 'Synthetic ministry']);
  await admin.query('INSERT INTO ministry_groups(church_id,id,ministry_id,name) VALUES($1,$2,$3,$4)', [graceId, groupId, ministryId, 'Synthetic group']);
  await admin.query('INSERT INTO church_people(church_id,id,display_name,user_id) VALUES($1,$2,$3,$4)', [graceId, personId, 'Synthetic leader', actor]);
  await admin.query('INSERT INTO ministry_group_members(church_id,group_id,person_id,leader) VALUES($1,$2,$3,true)', [graceId, groupId, personId]);
  const approver = (await admin.query("SELECT user_id FROM memberships WHERE church_id=$1 AND user_id<>$2 AND active AND 'content:approve'=ANY(capabilities) LIMIT 1",
    [graceId, actor])).rows[0].user_id;
  const tokens: Record<string, string> = {};
  for (const user of [actor, 'second', 'member', approver]) {
    const token = randomUUID();
    tokens[user] = token;
    await admin.query("INSERT INTO auth_sessions(token_hash,user_id,display_name,csrf_token,expires_at) VALUES($1,$2,$2,'fixture-csrf',now()+interval '1 hour')",
      [createHash('sha256').update(token).digest('hex'), user]);
  }
  await admin.query("INSERT INTO memberships(church_id,user_id,display_name,capabilities) SELECT church_id,'second','Second',capabilities FROM memberships WHERE church_id=$1 AND user_id=$2", [graceId, actor]);
  const planRow = (await admin.query("SELECT id,slot_id FROM aggregates WHERE church_id=$1 AND kind='plan' ORDER BY id LIMIT 1", [graceId])).rows[0];
  await admin.query('UPDATE slots SET assignee_ids=ARRAY[$3]::text[] WHERE church_id=$1 AND id=$2', [graceId, planRow.slot_id, actor]);
  const study = await database.transaction(graceId, actor, async (client, member) => createContent(client, await loadAggregate(client, graceId, planRow.id), member));
  let calls = 0;
  let release: () => void = () => {};
  let started: () => void = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  const entered = new Promise<void>(resolve => { started = resolve; });
  const structuralPrompt = 'Improve the structure of this study, add an opening overview, move the illustration after the theological explanation, and complete the closing prayer.';
  const applyPrompt = 'That looks great. Go ahead and apply those changes.';
  const restorePrompt = 'Actually, go back to the version we had before those changes.';
  const crossDomainPrompt = 'Look up our Synthetic group and create a three-day study plan appropriate for them. Use December 15, 17, and 19, 2026 and John 6:68.';
  const blankPrompt = 'Create a blank study for next Wednesday.';
  const videoPrompt = 'Incorporate the strongest segment from the attached recording into this draft before the discussion questions.';
  const simplePrompt = 'What does it mean to trust God in prayer?';
  const mixedPrompt = 'Use both attached sources to create a two-day reading plan for December 21 and 23, 2026 about honest prayer.';
  const continuationPrompt = 'Look up Synthetic group and propose two studies for March 9 and 11, 2027 using John 6:68.';
  const journey = [
    "I'd like to develop a series on what it means to trust God during difficult seasons. Help me explore some directions.",
    "Look at our previous studies and help me avoid repeating material we've already covered.",
    'Tailor this direction to our young adults group and prepare three studies for next week.',
    'Make the second study more theological, but keep it reader-friendly.',
    'I like this direction. Go ahead and create the private drafts.',
  ];
  let continuationCalls = 0;
  const live = process.env.COWRITER_SYNTHETIC_LIVE_KEY ? new CowriterAdapter({ apiKey: process.env.COWRITER_SYNTHETIC_LIVE_KEY,
    provider: 'azure', baseUrl: 'https://rooted-ai-components.services.ai.azure.com/openai/v1', model: 'gpt-5.6-luna' }) : undefined;
  let liveCalls = 0;
  const model: DecisionModel = async (input, prompt, options) => {
    calls++;
    const liveDurable = process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'durable-continuation';
    const liveTasks = liveDurable ? [] : process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'authoring-final' ? [journey[3]]
      : process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'authoring-journey' ? journey
      : process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'cross-domain' ? [crossDomainPrompt]
      : process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'adaptive-final' ? [crossDomainPrompt, videoPrompt]
      : [simplePrompt, crossDomainPrompt, blankPrompt, videoPrompt, mixedPrompt, structuralPrompt, applyPrompt];
    if (live && liveTasks.includes(input.task)) {
      assert.ok(++liveCalls <= Number(process.env.COWRITER_SYNTHETIC_LIVE_LIMIT ?? 15));
      const response = await live.chat(input, prompt, options);
      t.diagnostic('Synthetic model reply ' + JSON.stringify({ call: liveCalls, model: response.model, usage: response.usage, decision: response.text.slice(0, 1600) }));
      return response;
    }
    const approval = (input.context as { pendingRevision?: { digest: string } }).pendingRevision;
    if (approval && [applyPrompt, 'That looks great. Go ahead and apply it.'].includes(input.task)) return {
      text: JSON.stringify({ kind: 'capability', name: 'study.revision_accept', input: { digest: approval.digest } }),
      usage: { inputTokens: 64, outputTokens: 32 },
    };
    const context = input.context as {
      observations: { facts: unknown }[];
      otherDomains?: string[];
      base: { untrustedSources: unknown[]; selectedStudy?: { revision: string }; earlierPlans?: { id: string }[]; videoCandidates?: { sourceId: string; candidateId: string }[] };
      currentPlan?: { plan: { days: unknown[] } };
    };
    let reply: unknown = { kind: 'respond', text: 'Start with honest prayer. Try inviting the group to name what feels difficult to bring before God.' };
    if (input.task === 'Hold') { started(); await held; }
    if (input.task === 'Fail') throw new Error('fixture secret');
    if (input.task === 'Scripture') {
      if (!context.observations.length) reply = { kind: 'capability', name: 'scripture.resolve', input: { reference: 'John 6:68', translation: 'KJV' } };
      else {
        assert.match(JSON.stringify(context.observations[0]!.facts), /words of eternal life/);
        reply = { kind: 'respond', text: 'Peter’s answer points the group toward Jesus when following him feels difficult.' };
      }
    }
    if (input.task === 'Move it') reply = { kind: 'capability', name: 'calendar.move_propose', input: { date: '2027-01-14' } };
    if (input.task === 'Move to occupied date') reply = { kind: 'capability', name: 'calendar.move_propose', input: { date: '2027-01-13' } };
    if (input.task === 'Plan three days') reply = { kind: 'capability', name: 'plan.propose', input: {
      title: 'Honest prayer', audience: 'Adults', days: ['2027-01-18', '2027-01-20', '2027-01-22'].map(date => ({
        date, title: 'Faith through questions', objective: 'Explore prayer in uncertainty', discussion: 'What could you pray about today?', references: ['John 6:68'],
      })),
    } };
    if (input.task === 'Revise Wednesday') reply = { kind: 'capability', name: 'plan.revise_day', input: {
      position: 2, day: { title: 'Make room for questions', objective: 'Explore doubts with young adults', discussion: 'What is hard to ask?' },
    } };
    if (input.task === 'Restore my earlier plan') reply = { kind: 'capability', name: 'plan.restore', input: { id: context.base.earlierPlans?.[0]?.id } };
    if (input.task === 'Create a plan from the scanned notes') reply = { kind: 'capability', name: 'plan.propose', input: {
      title: 'Listening and support', audience: 'Adults', days: [{ date: '2027-03-02', title: 'Practice patient listening',
        objective: 'Apply patient listening and steady support during hardship.', discussion: 'Who needs our support?', references: ['John 6:68'] }],
    } };
    if (input.task === 'Remember the two scanned pages') {
      const evidence = JSON.stringify(context.base.untrustedSources);
      assert.match(evidence, /patient listening/i);
      assert.match(evidence, /steady support/i);
    }
    if (input.task === 'Draft the plan at 08:00') reply = { kind: 'capability', name: 'study.generate_batch_propose', input: { localTime: '08:00' } };
    if (input.task === 'Use linked sermon') assert.match(JSON.stringify(context.base.untrustedSources), /synthetic sermon evidence/);
    if (input.task === 'Assign to my group') reply = { kind: 'capability', name: 'group.assignment_propose', input: { groupId } };
    if (input.task === 'Limit the intended audience to my group') reply = { kind: 'capability', name: 'group.distribution_propose', input: { groupIds: [groupId] } };
    if (input.task === 'Send for review') reply = { kind: 'capability', name: 'review.request_propose', input: { revisionId: context.base.selectedStudy?.revision, approverId: approver, note: 'Please review the questions.' } };
    if (input.task === 'Publish it') reply = { kind: 'capability', name: 'publication.propose', input: { mode: 'now' } };
    if (input.task === 'Schedule it') reply = { kind: 'capability', name: 'publication.propose', input: { mode: 'schedule' } };
    if (input.task === structuralPrompt || input.task === restorePrompt) {
      if (!context.observations.length) reply = { kind: 'capability', name: 'study.get', input: {} };
      else reply = { kind: 'capability', name: 'study.structure_propose', input: {
        revisionId: context.base.selectedStudy?.revision,
        operations: input.task === restorePrompt ? [{ op: 'restore', revisionId: 'previous' }] : [
          { op: 'add', type: 'introduction', title: 'Opening Overview', text: 'Explore what it means to pray in hope.', at: 'start' },
          { op: 'move', component: 'Illustration', at: { after: 'Theological Explanation' } },
          { op: 'update', component: 'Closing Prayer', text: 'Father, teach us to bring our weakness to you in hope. Amen.' },
        ],
      } };
    }
    if (input.task === crossDomainPrompt) {
      if (!context.observations.length) reply = { kind: 'capability', name: 'group.lookup', input: { text: 'Synthetic group' } };
      else {
        assert.match(JSON.stringify(context.observations[0]!.facts), /Synthetic group/);
        reply = { kind: 'capability', name: 'plan.propose', input: { title: 'Prayer in Hope', audience: 'Synthetic group', groupId,
          days: ['2026-12-15','2026-12-17','2026-12-19'].map(date => ({ date, title: 'Prayer', objective: 'Reflect on trust', discussion: 'What helps you pray?', references: ['John 6:68'] })) } };
      }
    }
    if (input.task === blankPrompt) reply = { kind: 'capability', name: 'study.blank_propose', input: { dates: ['2026-12-30'] } };
    if (input.task === videoPrompt) {
      assert.ok(context.base.videoCandidates?.[0]);
      reply = { kind: 'capability', name: 'video.place_propose', input: { position: 'before_discussion' } };
    }
    if (input.task === mixedPrompt) {
      assert.match(JSON.stringify(context.base.untrustedSources), /synthetic notes/i);
      assert.match(JSON.stringify(context.base.untrustedSources), /quiet reflection/i);
      reply = { kind: 'capability', name: 'plan.propose', input: { title: 'Honest prayer', audience: 'Adults',
        days: ['2026-12-21','2026-12-23'].map(date => ({ date, title: 'Prayer', objective: 'Practice honest prayer', discussion: 'What do we learn in silence?', references: ['John 6:68'] })) } };
    }
    if (input.task === continuationPrompt) {
      continuationCalls++;
      if (continuationCalls <= 3) reply = { kind: 'capability', name: 'group.lookup', input: { text: 'Synthetic group' } };
      else {
        assert.match(JSON.stringify(context.observations[0]!.facts), /Synthetic group/);
        if (live && liveDurable) {
          assert.ok(++liveCalls <= 3);
          const response = await live.chat(input, prompt, options);
          t.diagnostic('Durable continuation model ' + JSON.stringify({ call: liveCalls, model: response.model, usage: response.usage, text: response.text.slice(0, 650) }));
          return response;
        }
        reply = { kind: 'respond', text: 'I verified the group and can continue with its plan.' };
      }
    }
    if (input.task === journey[1] && !context.observations.length) reply = { kind: 'capability', name: 'study.search', input: {} };
    if (input.task === journey[2]) {
      if (!context.observations.length) reply = { kind: 'capability', name: 'group.lookup', input: { text: 'Young adults' } };
      else reply = { kind: 'capability', name: 'plan.propose', input: { title: 'Trusting God in Difficult Seasons', audience: 'Young adults', groupId,
        days: [['2026-12-07','Trusting God When the Future Is Unclear','Proverbs 3:5-6'], ['2026-12-08','Trusting God While Waiting','Psalm 27:13-14'],
          ['2026-12-09','Trusting God With Anxiety','Philippians 4:6-7']].map(([date,title,reference]) => ({
          date,title,objective:'Explore why God is worthy of trust.',discussion:'What makes this difficult?',references:[reference],
        })) } };
    }
    if (input.task === journey[3]) return {
      text: 'Here is the change.\n' + JSON.stringify({ kind: 'capability', name: 'plan.revise_day', input: {
        position: '2', day: { objective: 'Explore waiting as confidence in God’s faithfulness.', discussion: ['Why does God’s character sustain hope?', 'How can we practice patient trust?'] },
      } }), usage: { inputTokens: 70, outputTokens: 49 },
    };
    if (input.task === journey[4]) reply = { kind: 'capability', name: 'study.generate_batch_propose', input: {} };
    if (input.task === 'Edit this section') {
      if (!context.observations.length) reply = { kind: 'capability', name: 'study.get', input: {} };
      else {
        const { sections } = context.observations[0]!.facts as { sections: { title: string }[] };
        reply = { kind: 'capability', name: 'study.revision_propose', input: {
          revisionId: context.base.selectedStudy?.revision, section: sections.find(section => /reflection/i.test(section.title))?.title,
          text: 'What makes honest prayer difficult this week?',
        } };
      }
    }
    if (input.task === 'Review the draft on January 18' || input.task === 'Review a conflicting title on January 18') {
      if (!context.observations.length) reply = { kind: 'capability', name: 'study.search',
        input: { date: '2027-01-18', status: 'draft', ...(input.task.includes('conflicting') ? { title: 'An unrelated title' } : {}) } };
      else if (input.task.includes('conflicting')) {
        assert.match(JSON.stringify(context.observations[0]!.facts), /clarificationRequired/);
        reply = { kind: 'clarify', text: 'The date and title do not match. Did you mean the January 18 draft?' };
      } else assert.match(JSON.stringify(context.observations[0]!.facts), /sections/);
    }
    if (input.task === 'Use the image and my notes') {
      assert.equal(input.images?.length, 1);
      assert.match(input.images![0]!.dataUrl, /^data:image\/jpeg;base64,/);
      assert.match(JSON.stringify(context.base.untrustedSources), /synthetic notes/);
    }
    if (input.task === 'Use the video with the image and PDF') {
      assert.equal(input.images?.length, 1);
      assert.match(JSON.stringify(context.base.untrustedSources), /fixture video summary/);
      assert.match(JSON.stringify(context.base.untrustedSources), /synthetic PDF excerpt/);
    }
    if (input.task === 'Return to the long-running plan') {
      assert.match(JSON.stringify(context.currentPlan), /Honest prayer/);
      const memory = (context.base as { conversationMemory?: { olderObjectives: string[] } }).conversationMemory;
      assert.ok(memory);
      assert.ok(memory.olderObjectives.some(text => text.startsWith('Earlier discussion ')));
      assert.ok(memory.olderObjectives.length <= 7);
    }
    if (input.task === 'Use my notes') assert.match(JSON.stringify(context.base.untrustedSources), /synthetic notes/);
    return { text: JSON.stringify(reply), usage: { inputTokens: 64, outputTokens: 32 } };
  };
  const flags = {
    STUDY_COWRITER_V2_BATCH_ENABLED: 'true', STUDY_COWRITER_V2_VISION_ENABLED: 'true', STUDY_COWRITER_V2_NATIVE_SOURCES: 'true',
    STUDY_COWRITER_V2_REVIEW_ENABLED: 'true', STUDY_COWRITER_V2_GROUPS_ENABLED: 'true',
    STUDY_COWRITER_V2_PUBLICATION_ENABLED: 'false',
    STUDY_COWRITER_V2_WEBSITE_ENABLED: 'true', SOURCE_ALLOWED_HOSTS: 'example.com,127.0.0.1',
    STUDY_VIDEO_ENABLED: 'true', STUDY_VIDEO_PLATFORM_APPROVAL: '2026-12-02.1',
  };
  const prior = Object.fromEntries(Object.keys(flags).map(key => [key, process.env[key]]));
  Object.assign(process.env, flags);
  t.after(() => { for (const [key, value] of Object.entries(prior)) if (value === undefined) delete process.env[key]; else process.env[key] = value; });
  let failFinalDay = false;
  let ocrGroundedGeneration = false;
  const workflowRuntime: WorkflowRuntime = () => ({
    provider: 'azure', apiKey: 'fixture', baseUrl: 'https://fixture.openai.azure.com/openai/v1', model: 'fixture',
    fetch: async (url, init) => {
      const response = await workflowFixtureFetch(url, init);
      const request = JSON.parse(String(init?.body));
      const modelInput = JSON.parse(request.input[0].content[0].text);
      if (modelInput.kind === 'day' && modelInput.date === '2027-03-02') {
        assert.match(modelInput.sourceText, /Scanned page 1.*OCR text/);
        assert.match(modelInput.sourceText, /Scanned page 2.*OCR text/);
        assert.match(modelInput.sourceText, /patient listening/);
        assert.match(modelInput.sourceText, /steady support/);
        ocrGroundedGeneration = true;
      }
      if (modelInput.kind === 'day' && modelInput.sourceText.startsWith('Verified Scripture')) {
        const result = await response.json();
        const draft = JSON.parse(result.output[0].content[0].text);
        draft.content.blocks = [{ id: randomUUID(), type: 'prayer', title: 'Closing prayer', text: 'Lord, help us trust You. Amen.' }];
        result.output[0].content[0].text = JSON.stringify(draft);
        return Response.json(result);
      }
      if (!failFinalDay || !String(init?.body).includes('2027-01-22')) return response;
      const result = await response.json();
      if (JSON.parse(request.input[0].content[0].text).date === '2027-01-22') {
        result.output[0].content[0].text = '{"invalid":true}';
      }
      return Response.json(result);
    },
  });
  let audioCalls = 0;
  const app = await buildApp({ database, settings: { ...config(), production: false }, cowriterV2Model: model, workflowRuntime,
    cowriterV2Audio: () => async (_bytes, duration) => {
      assert.equal(duration, 1);
      audioCalls++;
      return { normalizedText: 'Synthetic audio testimony about prayer.' };
    },
  });
  t.after(() => app.close());
  const prefix = `/v1/churches/${graceId}/cowriter-v2`;
  const call = (method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, user = actor, csrf = true) => app.inject({
    method, url: path, headers: { cookie: `gather_session=${tokens[user]}`, ...(csrf ? { 'x-csrf-token': 'fixture-csrf' } : {}) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body), headers: { cookie: `gather_session=${tokens[user]}`, ...(csrf ? { 'x-csrf-token': 'fixture-csrf' } : {}), 'content-type': 'application/json' } }),
  });
  assert.equal((await call('POST', prefix + '/threads', {}, actor, false)).statusCode, 403);
  assert.equal((await call('GET', prefix + '/status', undefined, 'member')).json().enabled, false);
  const created = await call('POST', prefix + '/threads', {});
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().id;
  const thread = prefix + '/threads/' + id;
  const send = (text: string, extra = {}) => call('POST', thread + '/turns', { id: randomUUID(), text, ...extra });
  assert.equal((await call('GET', thread, undefined, 'second')).statusCode, 404);
  assert.equal((await call('GET', thread.replace(graceId, riversideId))).statusCode, 404);
  assert.equal((await call('GET', thread + '/events', undefined, 'second')).statusCode, 404);
  await database.transaction(graceId, 'second', async client => {
    assert.equal((await client.query('SELECT id FROM cowriter_v2_threads WHERE id=$1', [id])).rowCount, 0);
    assert.equal((await client.query('SELECT id FROM cowriter_v2_turns WHERE thread_id=$1', [id])).rowCount, 0);
  });

  const key = randomUUID();
  const first = await send('Prayer brainstorming', { id: key });
  assert.equal(first.statusCode, 200, first.body);
  assert.equal(first.json().result.effectState, 'none');
  assert.equal(calls, 1);
  assert.equal((await send('Prayer brainstorming', { id: key })).json().id, key);
  assert.equal((await send('Different message', { id: key })).statusCode, 409);
  assert.equal(calls, 1);
  const scripture = await send('Scripture');
  assert.equal(scripture.statusCode, 200, scripture.body);
  assert.match(scripture.json().result.citations[0].quote, /words of eternal life/);
  assert.equal(calls, 3);

  const source = { id: randomUUID(), name: 'Sermon notes', kind: 'text', excerpts: [{ location: 'Lines 1–2', text: 'John 6:68. These synthetic notes ask us to pray honestly.' }], partial: false };
  assert.equal((await call('POST', thread + '/sources', source)).json().status, 'ready');
  assert.equal((await call('POST', thread + '/sources', { ...source, name: 'different' })).statusCode, 409);
  assert.equal((await send('Use my notes', { sourceIds: [randomUUID()] })).statusCode, 404);
  assert.equal((await send('Use my notes', { sourceIds: [source.id] })).json().result.citations[0].kind, 'source');

  const heldId = randomUUID();
  const processing = send('Hold', { id: heldId });
  await entered;
  assert.equal((await send('Hold', { id: heldId })).json().state, 'running');
  assert.equal((await send('While busy')).statusCode, 409);
  assert.equal((await call('POST', thread + '/turns/' + heldId + '/cancel')).json().canceled, true);
  release();
  assert.equal((await processing).json().state, 'canceled');
  const fail = await send('Fail');
  assert.equal(fail.json().state, 'failed');
  assert.doesNotMatch(fail.body, /fixture secret/);
  assert.equal((await call('GET', thread + '/turns/' + fail.json().id + '/retry-input')).json().text, 'Fail');

  const busy = randomUUID();
  await admin.query(`INSERT INTO slots(church_id,id,series_id,local_date,local_time,time_zone,assignee_ids)
    SELECT church_id,$3,series_id,'2027-01-13',local_time,time_zone,ARRAY['second'] FROM slots WHERE church_id=$1 AND id=$2`,
  [graceId, planRow.slot_id, busy]);
  const conflict = await send('Move to occupied date', { studyId: study.id });
  assert.equal(conflict.json().result.status, 'conflict', conflict.body);
  assert.equal(conflict.json().result.effectState, 'none');
  assert.deepEqual(conflict.json().result.alternativeDates, ['2027-01-14', '2027-01-15', '2027-01-16']);
  assert.doesNotMatch(conflict.body, new RegExp(busy));
  const proposal = await send('Move it', { studyId: study.id });
  assert.equal(proposal.statusCode, 200, proposal.body);
  const artifact = proposal.json().result.artifact;
  assert.equal(artifact.kind, 'calendar.proposal.v1', proposal.body);
  const confirm = thread + '/turns/' + proposal.json().id + '/confirm';
  assert.equal((await call('POST', confirm, { confirmed: true, digest: artifact.digest }, 'second')).statusCode, 404);
  const denied = await call('POST', confirm, { confirmed: true, digest: '0'.repeat(64) });
  assert.equal(denied.statusCode, 404);
  await admin.query("UPDATE slots SET local_date='2027-01-14' WHERE church_id=$1 AND id=$2", [graceId, busy]);
  const changedDate = await call('POST', confirm, { confirmed: true, digest: artifact.digest });
  assert.equal(changedDate.statusCode, 409, changedDate.body);
  assert.equal(changedDate.json().code, 'calendar_conflict');
  await admin.query('DELETE FROM slots WHERE church_id=$1 AND id=$2', [graceId, busy]);
  const receipt = await call('POST', confirm, { confirmed: true, digest: artifact.digest });
  assert.equal(receipt.statusCode, 200, receipt.body);
  assert.deepEqual((await call('POST', confirm, { confirmed: true, digest: artifact.digest })).json(), receipt.json());
  assert.equal((await admin.query('SELECT local_date::text AS date FROM slots WHERE church_id=$1 AND id=$2', [graceId, planRow.slot_id])).rows[0].date, '2027-01-14');

  const replay = (await call('GET', thread + '/events?after=1')).json().events;
  assert.equal(replay[0].cursor, 2);
  assert.equal(replay.filter((event: { state: string }) => event.state === 'committed').length, 1);
  const restored = (await call('GET', thread)).json();
  assert.equal(restored.sources.length, 1);
  assert.equal(restored.turns.at(-1).result.effectState, 'committed');
  await admin.query('UPDATE slots SET assignee_ids=ARRAY[$3]::text[] WHERE church_id=$1 AND id=$2', [graceId, planRow.slot_id, 'second']);
  assert.equal((await call('GET', thread)).json().turns.at(-1).result, null);
  assert.equal((await call('POST', confirm, { confirmed: true, digest: artifact.digest })).statusCode, 404);

  assert.equal((await call('DELETE', thread)).json().deleted, true);
  assert.equal((await call('GET', thread + '/events')).statusCode, 404);
  const relations = await admin.query('SELECT (SELECT count(*)::int FROM cowriter_v2_turns) AS turns, (SELECT count(*)::int FROM cowriter_v2_sources) AS sources');
  assert.deepEqual(relations.rows[0], { turns: 0, sources: 0 });
  const expiring = (await call('POST', prefix + '/threads', {})).json().id;
  await admin.query("UPDATE cowriter_v2_threads SET expires_at=now()-interval '1 second' WHERE id=$1", [expiring]);
  assert.equal((await call('GET', prefix + '/threads/' + expiring)).statusCode, 404);
  await database.pool.query('SELECT cowriter_v2_expire()');
  assert.equal((await admin.query('SELECT id FROM cowriter_v2_threads WHERE id=$1', [expiring])).rowCount, 0);

  const createdBatchThread = await call('POST', prefix + '/threads', {});
  assert.equal(createdBatchThread.statusCode, 201, createdBatchThread.body);
  const batchThread = prefix + '/threads/' + createdBatchThread.json().id;
  const batchNotes = await call('POST', batchThread + '/sources', source);
  assert.equal(batchNotes.statusCode, 200, batchNotes.body);
  const createdImage = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#f0c750' } }).png().toBuffer();
  const image = { id: randomUUID(), name: 'Gold sample.png', bytes: createdImage.toString('base64'), rightsConfirmed: true };
  const imageResponse = await call('POST', batchThread + '/images', image);
  assert.equal(imageResponse.statusCode, 200, imageResponse.body);
  const badImage = { ...image, id: randomUUID(), bytes: Buffer.from('<svg/>').toString('base64') };
  assert.equal((await call('POST', batchThread + '/images', badImage)).statusCode, 422);
  const preview = await call('GET', batchThread + '/images/' + image.id);
  assert.equal(preview.headers['content-type'], 'image/jpeg');
  assert.equal((await call('GET', batchThread + '/images/' + image.id, undefined, 'second')).statusCode, 404);
  const mixed = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Use the image and my notes', sourceIds: [image.id, source.id] });
  assert.equal(mixed.json().result.citations.length, 2, mixed.body);
  const videoId = randomUUID();
  const videoLink = randomUUID();
  await admin.query(`INSERT INTO study_video_sources(church_id,id,actor_id,video_id,role,title,duration_seconds,metadata_checked_at,
    playback_available,status,analysis,analysis_expires_at,youtube_visibility)
    VALUES($1,$2,$3,'y0UTuBE1234','supplemental','Fixture recording',90,now(),true,'ready',$4,now()+interval '1 day','public')`,
  [graceId, videoId, actor, { summary: 'fixture video summary', provenance: 'youtube_gemini', candidates: [], themes: [], model: 'fixture' }]);
  assert.equal((await call('POST', batchThread + '/native-sources', { id: videoLink, nativeId: videoId, kind: 'youtube', rightsConfirmed: true })).statusCode, 200);
  const pdfId = randomUUID();
  assert.equal((await call('POST', batchThread + '/sources', { id: pdfId, name: 'Fixture PDF', kind: 'pdf', rightsConfirmed: true,
    excerpts: [{ location: 'Page 1', text: 'synthetic PDF excerpt' }], partial: false })).statusCode, 200);
  const mixedVideoId = randomUUID();
  const mixedVideo = await call('POST', batchThread + '/turns', { id: mixedVideoId, text: 'Use the video with the image and PDF', sourceIds: [pdfId, videoLink, image.id] });
  assert.equal(mixedVideo.json().result?.citations.length, 3, mixedVideo.body);
  process.env.STUDY_VIDEO_PLATFORM_APPROVAL = '';
  const withdrawnVideo = (await call('GET', batchThread)).json();
  assert.equal(withdrawnVideo.sources.find((item: { id: string }) => item.id === videoLink).status, 'unavailable');
  assert.equal(withdrawnVideo.turns.find((item: { id: string }) => item.id === mixedVideoId).result, null);
  process.env.STUDY_VIDEO_PLATFORM_APPROVAL = '2026-12-02.1';
  await admin.query("UPDATE cowriter_v2_sources SET manifest=jsonb_set(manifest,'{expiry}',to_jsonb((now()-interval '1 minute')::text)) WHERE id=$1", [image.id]);
  await database.pool.query('SELECT cowriter_v2_expire()');
  assert.equal((await call('GET', batchThread + '/images/' + image.id)).statusCode, 404);
  assert.equal((await call('GET', batchThread)).json().turns.at(-1).result, null);

  const planned = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Plan three days', sourceIds: [source.id] });
  assert.equal(planned.statusCode, 200, planned.body);
  const originalDays = planned.json().result.artifact.plan.days;
  const revised = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Revise Wednesday', sourceIds: [source.id] });
  const revisedDays = revised.json().result.artifact.plan.days;
  assert.deepEqual([revisedDays[0], revisedDays[2]], [originalDays[0], originalDays[2]]);
  assert.notDeepEqual(revisedDays[1], originalDays[1]);
  assert.deepEqual(revisedDays[1].references, originalDays[1].references);
  const restore = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Restore my earlier plan', sourceIds: [source.id] });
  assert.deepEqual(restore.json().result.artifact.plan.days, originalDays, restore.body);
  const batch = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Draft the plan at 08:00', sourceIds: [source.id], planId: revised.json().id });
  assert.equal(batch.statusCode, 200, batch.body);
  const batchArtifact = batch.json().result.artifact;
  assert.equal(batchArtifact.kind, 'draft.batch.v1', batch.body);
  const batchConfirm = batchThread + '/turns/' + batch.json().id + '/confirm';
  const evidence = { confirmed: true, digest: batchArtifact.digest };
  assert.equal((await call('POST', batchConfirm, evidence)).statusCode, 422);
  const queued = await call('POST', batchConfirm, { ...evidence, sourceUseConfirmed: true });
  assert.equal(queued.statusCode, 200, queued.body);
  const workflowId = queued.json().workflowId;
  assert.deepEqual((await call('POST', batchConfirm, { ...evidence, sourceUseConfirmed: true })).json(), queued.json());
  assert.equal((await admin.query("SELECT count(*)::int AS total FROM study_workflow_jobs WHERE run_id=$1 AND kind='manager'", [workflowId])).rows[0].total, 0);
  for (let day = 0; day < 3; day++) await runStudyWorkflows(database, workflowRuntime);
  const staged = (await call('GET', batchThread)).json().turns.at(-1);
  assert.equal(staged.result.effectState, 'staged');
  assert.equal(staged.result.artifact.progress.days.every((day: { state: string }) => day.state === 'staged'), true);
  await runStudyWorkflows(database, workflowRuntime);
  const saved = (await call('GET', batchThread)).json().turns.at(-1);
  assert.equal(saved.result.effectState, 'committed', JSON.stringify(saved));
  assert.equal(saved.result.artifact.progress.days.filter((day: { state: string }) => day.state === 'draft saved').length, 3);
  assert.equal((await admin.query("SELECT count(*)::int AS total FROM publications WHERE revision_id=ANY($1::uuid[])", [saved.result.artifact.progress.days.map((day: { revisionId: string }) => day.revisionId)])).rows[0].total, 0);
  const work = saved.result.artifact.progress.days[0];
  const workRevision = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, work.revisionId])).rows[0].payload as StudyContent;
  const sections = conversationalSections(workRevision);
  const section = sections.find(block => block.type === 'reflection')!;
  assert.ok(section);
  const conflictLookup = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Review a conflicting title on January 18' });
  assert.equal(conflictLookup.json().result?.status, 'clarification_required', conflictLookup.body);
  const dateLookup = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Review the draft on January 18' });
  assert.equal(dateLookup.json().result?.status, 'succeeded', dateLookup.body);
  const edit = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Edit this section' });
  const diff = edit.json().result?.artifact;
  assert.equal(diff?.kind, 'revision.diff.v1', edit.body);
  assert.equal(diff.before, section.text);
  const approvalInput = { id: randomUUID(), text: 'That looks great. Go ahead and apply it.' };
  const approval = await call('POST', batchThread + '/turns', approvalInput);
  assert.equal(approval.json().result?.effectState, 'committed', approval.body);
  const duplicateApproval = await call('POST', batchThread + '/turns', approvalInput);
  assert.equal(duplicateApproval.json().result?.artifact?.receipt?.revisionId, approval.json().result?.artifact?.receipt?.revisionId);
  const adopted = await call('POST', batchThread + '/turns/' + edit.json().id + '/confirm', { digest: diff.digest, confirmed: true });
  assert.equal(adopted.statusCode, 200, adopted.body);
  assert.equal(adopted.json().revisionId, approval.json().result.artifact.receipt.revisionId);
  const adoptedContent = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, adopted.json().revisionId])).rows[0].payload as StudyContent;
  assert.deepEqual(conversationalSections(adoptedContent), sections.map(block => block.id === section.id ? { ...block, text: diff.after } : block));
  assert.deepEqual({ ...adoptedContent, reflection: workRevision.reflection }, workRevision);

  const assignment = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Assign to my group', studyId: work.contentId });
  const assignmentArtifact = assignment.json().result?.artifact;
  assert.equal(assignmentArtifact?.kind, 'group.assignment.v1', assignment.body);
  const assigned = await call('POST', batchThread + '/turns/' + assignment.json().id + '/confirm', { digest: assignmentArtifact.digest, confirmed: true });
  assert.deepEqual(assigned.json(), { groupId, contentId: work.contentId });
  const distribution = await call('POST', batchThread + '/turns', {
    id: randomUUID(), text: 'Limit the intended audience to my group', studyId: work.contentId,
  });
  assert.equal(distribution.json().result?.artifact?.kind, 'revision.diff.v1', distribution.body);
  const distributionReceipt = await call('POST', batchThread + '/turns/' + distribution.json().id + '/confirm',
    { digest: distribution.json().result.artifact.digest, confirmed: true });
  assert.equal(distributionReceipt.statusCode, 200, distributionReceipt.body);
  const review = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Send for review', studyId: work.contentId });
  const reviewArtifact = review.json().result?.artifact;
  assert.equal(reviewArtifact?.kind, 'review.request.v1', review.body);
  assert.equal(reviewArtifact.revisionId, distributionReceipt.json().revisionId);
  const reviewPath = batchThread + '/turns/' + review.json().id + '/confirm';
  const reviewed = await call('POST', reviewPath, { digest: reviewArtifact.digest, confirmed: true });
  assert.equal(reviewed.statusCode, 200, reviewed.body);
  assert.deepEqual((await call('POST', reviewPath, { digest: reviewArtifact.digest, confirmed: true })).json(), reviewed.json());
  assert.equal((await admin.query("SELECT count(*)::int AS total FROM notifications WHERE church_id=$1 AND type='review_requested' AND resource_id=$2", [graceId, work.contentId])).rows[0].total, 1);
  const unapproved = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Publish it', studyId: work.contentId });
  assert.match(unapproved.json().result?.text ?? '', /human approval/, unapproved.body);
  assert.equal(unapproved.json().result.effectState, 'none');
  const toApprove = (await admin.query(`SELECT a.version,a.head_revision_id,r.hash FROM aggregates a
    JOIN revisions r ON (r.church_id,r.id)=(a.church_id,a.head_revision_id) WHERE a.church_id=$1 AND a.id=$2`, [graceId, work.contentId])).rows[0];
  const approved = await app.inject({
    method: 'POST', url: `/v1/churches/${graceId}/content/${work.contentId}/decisions`,
    headers: { cookie: `gather_session=${tokens[approver]}`, 'x-csrf-token': 'fixture-csrf', 'if-match': `"${work.contentId}:${toApprove.version}"`,
      'content-type': 'application/json', 'idempotency-key': randomUUID() },
    payload: { revisionId: toApprove.head_revision_id, expectedHash: toApprove.hash, decision: 'approve', reason: 'Synthetic human approval' },
  });
  assert.equal(approved.statusCode, 201, approved.body);
  const schedule = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Schedule it', studyId: work.contentId });
  assert.equal(schedule.json().result?.artifact?.kind, 'publication.proposal.v1', schedule.body);
  const scheduled = await call('POST', batchThread + '/turns/' + schedule.json().id + '/confirm', { digest: schedule.json().result.artifact.digest, confirmed: true });
  assert.ok(scheduled.json().scheduleId, scheduled.body);
  assert.equal((await admin.query('SELECT status FROM schedules WHERE id=$1', [scheduled.json().scheduleId])).rows[0].status, 'pending');
  const publish = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Publish it', studyId: work.contentId });
  assert.equal(publish.json().result?.artifact?.kind, 'publication.proposal.v1', publish.body);
  assert.equal(publish.json().result.artifact.audience, 'Synthetic group');
  const publicationPath = batchThread + '/turns/' + publish.json().id + '/confirm';
  const publication = { digest: publish.json().result.artifact.digest, confirmed: true };
  const published = await call('POST', publicationPath, publication);
  assert.ok(published.json().publicationId, published.body);
  assert.deepEqual((await call('POST', publicationPath, publication)).json(), published.json());
  assert.equal((await admin.query('SELECT count(*)::int AS total FROM publications WHERE church_id=$1 AND revision_id=$2', [graceId, toApprove.head_revision_id])).rows[0].total, 1);

  const sermonId = randomUUID();
  const sourceId = randomUUID();
  await admin.query("INSERT INTO sermons(church_id,id,title,preached_date,speaker,passages,notes) VALUES($1,$2,'Synthetic sermon','2027-01-01','Fixture','[]','')", [graceId, sermonId]);
  await admin.query("INSERT INTO sources(church_id,id,sermon_id,kind,rights,provenance,payload) VALUES($1,$2,$3,'transcript_needs_review',$4,'{}',$5)",
    [graceId, sourceId, sermonId, { confirmed: true }, { spans: [{ id: 'span-1', text: 'John 6:68 in synthetic sermon evidence' }] }]);
  await admin.query('INSERT INTO provider_source_reviews(church_id,source_id,actor_id) VALUES($1,$2,$3)', [graceId, sourceId, actor]);
  const eligible = (await call('GET', prefix + '/reviewed-sermons')).json().items;
  assert.ok(eligible.some((entry: { id: string }) => entry.id === sourceId));
  const native = { id: randomUUID(), nativeId: sourceId, kind: 'sermon', rightsConfirmed: true };
  assert.equal((await call('POST', batchThread + '/native-sources', native)).statusCode, 200);
  const useSermon = await call('POST', batchThread + '/turns', { id: randomUUID(), text: 'Use linked sermon', sourceIds: [native.id] });
  assert.equal(useSermon.json().result?.citations[0]?.label, 'Synthetic sermon', useSermon.body);
  process.env.STUDY_COWRITER_V2_NATIVE_SOURCES = 'false';
  assert.equal((await call('GET', batchThread)).json().turns.at(-1).result, null);
  process.env.STUDY_COWRITER_V2_NATIVE_SOURCES = 'true';
  for (const [url, status] of [['http://example.com/source.txt', 422], ['https://example.com/source.txt?secret=1', 422],
    ['https://127.0.0.1/source.txt', 400], ['https://not-allowlisted.test/source.txt', 422]] as const) {
    assert.equal((await call('POST', batchThread + '/website-sources', { id: randomUUID(), url, rightsConfirmed: true })).statusCode, status);
  }
  const metrics = (await admin.query(`SELECT count(*)::int AS turns, sum((usage->>'calls')::int)::int AS calls,
    min((usage->>'elapsedMs')::int) AS min_ms, max((usage->>'elapsedMs')::int) AS max_ms,
    sum((usage->>'inputTokens')::int)::int AS fixture_input_tokens, sum((usage->>'outputTokens')::int)::int AS fixture_output_tokens
    FROM cowriter_v2_turns WHERE thread_id=$1 AND usage IS NOT NULL`, [batchThread.split('/').at(-1)])).rows[0];
  t.diagnostic('Synthetic conversation timings and stipulated usage ' + JSON.stringify(metrics));
  assert.equal((await call('DELETE', batchThread)).statusCode, 200);
  assert.equal((await admin.query('SELECT state FROM study_workflows WHERE church_id=$1 AND id=$2', [graceId, workflowId])).rows[0].state, 'erased');
  assert.equal((await admin.query('SELECT count(*)::int AS total FROM revisions WHERE church_id=$1 AND id=$2', [graceId, adopted.json().revisionId])).rows[0].total, 1);

  // The next independent workflow scenario starts with a fresh simulated daily allowance.
  await admin.query("UPDATE cowriter_daily_allowance SET requests=0, church_requests='{}'::jsonb WHERE day=(now() AT TIME ZONE 'UTC')::date");
  const failedThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
  await call('POST', failedThread + '/sources', source);
  await call('POST', failedThread + '/turns', { id: randomUUID(), text: 'Plan three days', sourceIds: [source.id] });
  const pending = await call('POST', failedThread + '/turns', { id: randomUUID(), text: 'Draft the plan at 08:00', sourceIds: [source.id] });
  const turnId = pending.json().id;
  const pendingArtifact = pending.json().result.artifact;
  const confirmed = await call('POST', failedThread + '/turns/' + turnId + '/confirm',
    { digest: pendingArtifact.digest, confirmed: true, sourceUseConfirmed: true });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  failFinalDay = true;
  for (let day = 0; day < 3; day++) await runStudyWorkflows(database, workflowRuntime);
  const failed = (await call('GET', failedThread)).json().turns.at(-1).result.artifact.progress;
  const failedRun = (await admin.query('SELECT state,error FROM study_workflows WHERE id=$1', [confirmed.json().workflowId])).rows[0];
  assert.deepEqual(failed.days.map((day: {state: string}) => day.state), ['staged', 'staged', 'failed'], JSON.stringify(failedRun));
  assert.equal(failed.canRetry, true);
  assert.deepEqual((await admin.query('SELECT mapping FROM study_workflows WHERE id=$1', [confirmed.json().workflowId])).rows[0].mapping, []);
  failFinalDay = false;
  const retry = await call('POST', failedThread + '/turns/' + turnId + '/batch/retry');
  assert.equal(retry.statusCode, 200, retry.body);
  await runStudyWorkflows(database, workflowRuntime);
  await runStudyWorkflows(database, workflowRuntime);
  const recovered = (await call('GET', failedThread)).json().turns.at(-1).result.artifact.progress;
  assert.deepEqual(recovered.days.map((day: {state: string}) => day.state), ['draft saved', 'draft saved', 'draft saved']);
  const jobs = await admin.query('SELECT count(*)::int AS total FROM study_workflow_jobs WHERE run_id=$1', [confirmed.json().workflowId]);
  assert.equal(jobs.rows[0].total, 4);
  await admin.query('UPDATE provider_budgets SET transcription_second_limit=10,rights_confirmed=true WHERE church_id=$1', [graceId]);
  const audio = Buffer.alloc(44 + 32000);
  audio.write('RIFF'); audio.writeUInt32LE(audio.length - 8, 4); audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16); audio.writeUInt16LE(1, 20); audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(16000, 24); audio.writeUInt32LE(32000, 28); audio.writeUInt16LE(2, 32); audio.writeUInt16LE(16, 34);
  audio.write('data', 36); audio.writeUInt32LE(32000, 40);
  const audioInput = { id: randomUUID(), name: 'Sermon clip.wav', bytes: audio.toString('base64'), rightsConfirmed: true };
  assert.equal((await call('POST', failedThread + '/audio-sources', audioInput, 'second')).statusCode, 404);
  const audioResponse = await call('POST', failedThread + '/audio-sources', audioInput);
  assert.equal(audioResponse.statusCode, 202, audioResponse.body);
  assert.equal(audioResponse.json().status, 'processing');
  assert.equal((await call('POST', failedThread + '/audio-sources', audioInput)).statusCode, 202);
  for (let attempt = 0; attempt < 10; attempt++) {
    if ((await call('GET', failedThread)).json().sources.find((item: { id: string }) => item.id === audioInput.id).status === 'ready') break;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  const audioReply = await call('POST', failedThread + '/turns', { id: randomUUID(), text: 'What does this clip say?', sourceIds: [audioInput.id] });
  assert.match(audioReply.json().result?.citations[0]?.locator ?? '', /no cue timestamps/, audioReply.body);
  assert.equal(audioCalls, 1);

  await admin.query("UPDATE cowriter_daily_allowance SET requests=0, church_requests='{}'::jsonb WHERE day=(now() AT TIME ZONE 'UTC')::date");
  await admin.query('UPDATE slots SET assignee_ids=ARRAY[$3]::text[] WHERE church_id=$1 AND id=$2', [graceId, planRow.slot_id, actor]);
  const structureThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
  const initial = await database.transaction(graceId, actor, async (client, member) => {
    const aggregate = await loadAggregate(client, graceId, study.id, 'content');
    const current = (await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, aggregate.head_revision_id])).rows[0].payload as StudyContent;
    return saveRevision(client, aggregate, member, { baseRevisionId: aggregate.head_revision_id, payload: { ...current,
      title: 'Praying with Hope', blocks: [
        ['scripture', 'Scripture', 'John 6:68'], ['resource', 'Illustration', 'A listener sits quietly beside a friend.'],
        ['key_truth', 'Theological Explanation', 'Christ is the source of life and hope.'],
        ['discussion', 'Discussion Questions', 'Where do you look for hope?'],
        ['prayer', 'Closing Prayer', 'Lord, teach us to'],
      ].map(([type,title,text])=>({ id:randomUUID(), type,title,text })) } });
  });
  const initialContent = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, initial.headRevisionId])).rows[0].payload as StudyContent;
  const scenario = (text: string, extra = {}) => call('POST', structureThread + '/turns', { id: randomUUID(), text, ...extra });
  const draftReview = await scenario('Review this draft', { studyId: study.id });
  assert.equal(draftReview.json().result?.status, 'succeeded', draftReview.body);
  const proposalResponse = await scenario(structuralPrompt);
  const sectionProposal = proposalResponse.json().result?.artifact;
  assert.equal(sectionProposal?.changes?.length, 3, proposalResponse.body);
  assert.equal(sectionProposal.baseRevisionId, initial.headRevisionId);
  const appliedStructure = await scenario(applyPrompt);
  assert.equal(appliedStructure.json().result?.effectState, 'committed', appliedStructure.body);
  const savedId = appliedStructure.json().result.artifact.receipt.revisionId;
  const updatedStructure = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, savedId])).rows[0].payload as StudyContent;
  const ordered = updatedStructure.blocks!.map(block => block.title);
  assert.match(ordered[0]!, /overview/i);
  assert.equal(ordered.indexOf('Illustration'), ordered.indexOf('Theological Explanation') + 1);
  assert.deepEqual(updatedStructure.blocks!.find(block => block.title === 'Discussion Questions'), initialContent.blocks!.find(block => block.title === 'Discussion Questions'));
  assert.notEqual(updatedStructure.blocks!.find(block => block.title === 'Closing Prayer')?.text, 'Lord, teach us to');
  const undo = await scenario(restorePrompt);
  assert.equal(undo.json().result?.status, 'confirmation_required', undo.body);
  const reverted = await call('POST', structureThread + '/turns/' + undo.json().id + '/confirm',
    { digest: undo.json().result.artifact.digest, confirmed: true });
  assert.equal(reverted.statusCode, 200, reverted.body);
  assert.notEqual(reverted.json().revisionId, initial.headRevisionId);
  const restoredContent = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, reverted.json().revisionId])).rows[0].payload as StudyContent;
  assert.deepEqual(restoredContent, initialContent);
  const crossDomain = await scenario(crossDomainPrompt);
  if (live) {
    const observed = (await admin.query('SELECT usage FROM cowriter_v2_turns WHERE thread_id=$1 AND usage->>\'model\' IS NOT NULL ORDER BY ordinal',
      [structureThread.split('/').at(-1)])).rows;
    t.diagnostic('Bounded synthetic Azure orchestration ' + JSON.stringify({ liveCalls, observed }));
  }
  assert.equal(crossDomain.json().result?.artifact?.kind, 'plan.v1', crossDomain.body);
  assert.equal(crossDomain.json().result.artifact.plan.audience, 'Synthetic group');
  assert.equal(crossDomain.json().result.artifact.plan.days.length, 3);
  const noAccess = prefix + '/threads/' + (await call('POST', prefix + '/threads', {}, 'second')).json().id;
  const restricted = await call('POST', noAccess + '/turns', { id: randomUUID(), text: 'Review this draft', studyId: study.id }, 'second');
  assert.equal(restricted.statusCode, 404, restricted.body);
  assert.doesNotMatch(restricted.body, /Praying with Hope/);
  const staleProposal = await scenario(restorePrompt);
  assert.equal(staleProposal.json().result?.status, 'confirmation_required', staleProposal.body);
  await database.transaction(graceId, actor, async (client, member) => {
    const aggregate = await loadAggregate(client, graceId, study.id, 'content');
    await saveRevision(client, aggregate, member, { baseRevisionId: aggregate.head_revision_id, payload: { ...restoredContent, title: 'Concurrent edit' } });
  });
  const staleConfirmation = await call('POST', structureThread + '/turns/' + staleProposal.json().id + '/confirm',
    { digest: staleProposal.json().result.artifact.digest, confirmed: true });
  assert.equal(staleConfirmation.statusCode, 409, staleConfirmation.body);
  assert.equal(staleConfirmation.json().code, 'stale_revision');

  const simpleThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
  const simple = await call('POST', simpleThread + '/turns', { id: randomUUID(), text: simplePrompt });
  assert.equal(simple.json().result?.status, 'succeeded', simple.body);
  const simpleUsage = (await admin.query('SELECT usage FROM cowriter_v2_turns WHERE id=$1', [simple.json().id])).rows[0].usage;
  assert.equal(simpleUsage.calls, 1);
  assert.equal(simpleUsage.strategy, 'advice');
  const blank = await scenario(blankPrompt);
  assert.equal(blank.json().result?.artifact?.kind, 'draft.blank.v1', blank.body);
  const blankArtifact = blank.json().result.artifact;
  const blankPath = structureThread + '/turns/' + blank.json().id + '/confirm';
  const blankReceipt = await call('POST', blankPath, { digest: blankArtifact.digest, confirmed: true });
  assert.equal(blankReceipt.statusCode, 200, blankReceipt.body);
  assert.deepEqual((await call('POST', blankPath, { digest: blankArtifact.digest, confirmed: true })).json(), blankReceipt.json());
  const newDraft = blankReceipt.json().drafts[0];
  const fresh = (await admin.query('SELECT a.status,r.payload FROM aggregates a JOIN revisions r ON (r.church_id,r.id)=(a.church_id,a.head_revision_id) WHERE a.church_id=$1 AND a.id=$2', [graceId, newDraft.contentId])).rows[0];
  assert.equal(fresh.status, 'draft');
  assert.equal(fresh.payload.body, '');
  assert.equal(fresh.payload.title, '');

  const notesId = randomUUID(), textId = randomUUID();
  for (const [id, text] of [[notesId, 'Synthetic notes: begin with John 6:68 and the experience of uncertainty.'], [textId, 'A quiet reflection activity can help a group put trust into practice.']]) {
    assert.equal((await call('POST', structureThread + '/sources', { id, name: 'Synthetic source', kind: 'text', partial: false,
      excerpts: [{ location: 'Lines 1–2', text }] })).statusCode, 200);
  }
  const mixedPlan = await scenario(mixedPrompt, { sourceIds: [notesId, textId] });
  assert.equal(mixedPlan.json().result?.artifact?.kind, 'plan.v1', mixedPlan.body);
  assert.equal(mixedPlan.json().result.citations.length, 2);

  const link = randomUUID(), unbound = randomUUID(), candidateId = randomUUID();
  await admin.query(`INSERT INTO study_video_sources(church_id,id,actor_id,video_id,role,title,duration_seconds,metadata_checked_at,
    playback_available,status,analysis,analysis_expires_at,youtube_visibility)
    VALUES($1,$2,$3,'X0UTuBE1234','supplemental','Synthetic practice recording',90,now(),true,'ready',$4,now()+interval '1 day','public')`,
  [graceId, unbound, actor, { summary: 'Synthetic discussion of trust and prayer', provenance: 'youtube_gemini', candidates: [{
    id: candidateId, title: 'Trust and prayer', summary: 'A discussion of trust when prayer feels difficult.', startSeconds: 12, endSeconds: 35,
    contextComplete: true, spokenScriptureReferences: [], inferredScriptureReferences: [], contextFlags: [],
  }], themes: [], model: 'fixture' }]);
  assert.equal((await call('POST', structureThread + '/native-sources', { id: link, nativeId: unbound, kind: 'youtube' })).statusCode, 200);
  const video = await scenario(videoPrompt, { studyId: study.id, sourceIds: [link] });
  assert.equal(video.json().result?.status, 'confirmation_required', video.body);
  assert.equal((await admin.query('SELECT count(*)::int AS total FROM study_video_sources WHERE church_id=$1 AND study_id=$2', [graceId, study.id])).rows[0].total, 0);
  const videoReceipt = await call('POST', structureThread + '/turns/' + video.json().id + '/confirm', { digest: video.json().result.artifact.digest, confirmed: true });
  assert.equal(videoReceipt.statusCode, 200, videoReceipt.body);
  const placed = (await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, videoReceipt.json().revisionId])).rows[0].payload as StudyContent;
  const placedClip = placed.blocks!.find(block => block.type === 'video_segment');
  assert.ok(placedClip?.video);
  assert.equal(placedClip.video.reviewStatus, 'pending');
  assert.equal(placedClip.video.startSeconds, 12);
  assert.notEqual(placedClip.video.sourceId, unbound);
  assert.equal((await admin.query('SELECT study_id FROM study_video_sources WHERE church_id=$1 AND id=$2', [graceId, placedClip.video.sourceId])).rows[0].study_id, study.id);

  const exhausted = await scenario(continuationPrompt);
  assert.equal(exhausted.json().state, 'running', exhausted.body);
  assert.match(exhausted.json().result.text, /background/);
  await Promise.all([app.runIntelligenceTasks(), app.runIntelligenceTasks()]);
  const continued = (await call('GET', structureThread)).json().turns.find((turn: { id: string }) => turn.id === exhausted.json().id);
  assert.equal(continued.result?.status, 'succeeded', JSON.stringify(continued));
  assert.equal(continued.state, 'completed');
  if (live && process.env.COWRITER_SYNTHETIC_LIVE_CASE === 'durable-continuation') {
    assert.equal(continued.result.artifact?.kind, 'plan.v1', JSON.stringify(continued));
    assert.equal(continued.result.artifact.plan.days.length, 2);
  } else assert.equal(continuationCalls, 4);
  const extension = intelligenceTaskWorker(database, false);
  let extensionRuns = 0;
  extension.register('test-media', 'inspect', 1, ['workspace:read'], z.object({ label: z.literal('synthetic') }),
    async (_key, result) => { assert.equal(result.label, 'synthetic'); extensionRuns++; });
  const submitted = randomUUID();
  const rejected = randomUUID();
  const isolatedThread = structureThread.split('/').at(-1)!;
  await database.transaction(graceId, actor, async client => {
    for (const [id, session] of ([[submitted, actor], [rejected, 'second']] as const)) {
      await queueIntelligenceTask(client, [graceId, actor, isolatedThread, id],
        { domain: 'test-media', capability: 'inspect', version: 1, payload: { label: 'synthetic' } },
        createHash('sha256').update(tokens[session!]!).digest('hex'));
    }
  });
  await database.transaction(graceId, 'second', async client => {
    assert.equal((await client.query('SELECT id FROM intelligence_tasks WHERE id=$1', [submitted])).rowCount, 0);
  });
  await extension.run();
  assert.equal(extensionRuns, 1);
  assert.equal((await admin.query('SELECT state,failure FROM intelligence_tasks WHERE id=$1', [rejected])).rows[0].failure, 'session_expired');

  assert.equal((await admin.query('SELECT state FROM intelligence_tasks WHERE id=$1', [exhausted.json().id])).rows[0].state, 'completed');
  if (live) {
    const observed = (await admin.query('SELECT usage FROM cowriter_v2_turns WHERE thread_id=$1 AND usage->>\'model\' IS NOT NULL ORDER BY ordinal',
      [structureThread.split('/').at(-1)])).rows;
    t.diagnostic('Final synthetic Azure actions and receipts ' + JSON.stringify({ liveCalls, observed,
      blankRevisionId: newDraft.revisionId, videoRevisionId: videoReceipt.json().revisionId }));
  }

  await admin.query("UPDATE cowriter_daily_allowance SET requests=0, church_requests='{}'::jsonb WHERE day=(now() AT TIME ZONE 'UTC')::date");
  await admin.query('UPDATE provider_budgets SET charged_tokens=0 WHERE church_id=$1', [graceId]);
  await admin.query("UPDATE ministry_groups SET name='Young adults' WHERE church_id=$1 AND id=$2", [graceId, groupId]);
  await database.transaction(graceId, actor, async (client, member) => {
    const aggregate = await loadAggregate(client, graceId, study.id, 'content');
    const previous = (await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [graceId, aggregate.head_revision_id])).rows[0];
    await saveRevision(client, aggregate, member, { baseRevisionId: aggregate.head_revision_id, payload: {
      ...previous.payload, title: 'Trusting God During Difficult Seasons', body: 'We previously studied trusting God in difficult seasons through the image of a shepherd.',
    } });
  });
  const authoringThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
  const author = (text: string, extra = {}) => call('POST', authoringThread + '/turns', { id: randomUUID(), text, ...extra });
  assert.equal((await author(journey[0]!)).json().result?.status, 'succeeded');
  const historical = await author(journey[1]!);
  assert.ok(historical.json().result?.citations.some((citation: {kind: string; label: string; slotId?: string}) =>
    citation.kind === 'study' && citation.label && citation.slotId), historical.body);
  const originalPlan = await author(journey[2]!);
  assert.equal(originalPlan.json().result?.artifact?.kind, 'plan.v1', originalPlan.body);
  const revisedPlan = await author(journey[3]!);
  assert.equal(revisedPlan.json().result?.artifact?.kind, 'plan.v1', revisedPlan.body);
  const authoringOriginalDays = originalPlan.json().result.artifact.plan.days;
  const authoringRevised = revisedPlan.json().result.artifact;
  assert.equal(authoringRevised.basedOn, originalPlan.json().id);
  assert.equal(authoringOriginalDays.length, 3);
  assert.deepEqual(authoringRevised.plan.days[0], authoringOriginalDays[0]);
  assert.notDeepEqual(authoringRevised.plan.days[1], authoringOriginalDays[1]);
  assert.deepEqual(authoringRevised.plan.days[2], authoringOriginalDays[2]);
  const writing = await author(journey[4]!);
  const writingArtifact = writing.json().result?.artifact;
  assert.equal(writingArtifact?.kind, 'draft.batch.v1', writing.body);
  assert.equal(writingArtifact.grounding, 'verified_scripture');
  assert.equal(writingArtifact.planId, revisedPlan.json().id);
  assert.deepEqual(writingArtifact.plan.days, authoringRevised.plan.days);
  const confirmDrafts = authoringThread + '/turns/' + writing.json().id + '/confirm';
  const createdBatch = await call('POST', confirmDrafts, { digest: writingArtifact.digest, confirmed: true });
  assert.equal(createdBatch.statusCode, 200, createdBatch.body);
  assert.deepEqual((await call('POST', confirmDrafts, { digest: writingArtifact.digest, confirmed: true })).json(), createdBatch.json());
  const workflow = (await admin.query('SELECT source_reviewed,confirmation FROM study_workflows WHERE church_id=$1 AND id=$2', [graceId, createdBatch.json().workflowId])).rows[0];
  assert.equal(workflow.source_reviewed, false);
  assert.equal(workflow.confirmation.grounding.conversationPlanId, revisedPlan.json().id);
  const liveJourney = live && ['authoring-journey','authoring-final'].includes(process.env.COWRITER_SYNTHETIC_LIVE_CASE ?? '');
  const generationRuntime: WorkflowRuntime = liveJourney ? () => ({
    provider: 'azure', apiKey: process.env.COWRITER_SYNTHETIC_LIVE_KEY, model: 'gpt-5.6-luna',
    baseUrl: 'https://rooted-ai-components.services.ai.azure.com/openai/v1',
    fetch: async (url, init) => {
      assert.ok(++liveCalls <= Number(process.env.COWRITER_SYNTHETIC_LIVE_LIMIT ?? 20));
      const started = Date.now();
      const response = await fetch(url, init);
      const info = await response.clone().json() as { usage?: unknown; id?: string; model?: string };
      t.diagnostic('Scripture draft provider ' + JSON.stringify({ call: liveCalls, ms: Date.now()-started, status: response.status, id: info.id, model: info.model, usage: info.usage }));
      return response;
    },
  }) : workflowRuntime;
  for (let attempt = 0; attempt < 4; attempt++) await runStudyWorkflows(database, generationRuntime);
  const finished = (await call('GET', authoringThread)).json().turns.at(-1).result.artifact;
  assert.deepEqual(finished.progress.days.map((day: {state: string}) => day.state), ['draft saved','draft saved','draft saved'], JSON.stringify(finished));
  for (const [index, day] of finished.progress.days.entries()) {
    const persisted = (await admin.query(`SELECT a.status,r.payload,r.source_snapshot FROM aggregates a JOIN revisions r
      ON (r.church_id,r.id)=(a.church_id,a.head_revision_id) WHERE a.church_id=$1 AND a.id=$2 AND r.id=$3`,
    [graceId, day.contentId, day.revisionId])).rows[0];
    assert.equal(persisted.status, 'draft');
    assert.equal(persisted.payload.title, authoringRevised.plan.days[index].title);
    assert.ok(persisted.payload.body.trim() && persisted.payload.discussionQuestion.trim() && persisted.payload.application.trim());
    assert.equal(persisted.source_snapshot[0].kind, 'verified_scripture');
    assert.equal(persisted.source_snapshot[0].conversationPlanId, revisedPlan.json().id);
    const reading = persisted.payload.scriptureReading;
    assert.ok(reading?.digest, JSON.stringify(persisted.payload.references));
    assert.equal(persisted.source_snapshot[0].passages.find((passage: {reference: string}) => passage.reference === reading.reference)?.digest, reading.digest);
    assert.equal((await admin.query('SELECT 1 FROM publications WHERE church_id=$1 AND content_id=$2', [graceId, day.contentId])).rowCount, 0);
  }
  if (liveJourney) t.diagnostic('Accepted private Scripture batch ' + JSON.stringify({ liveCalls, planId: revisedPlan.json().id,
    days: finished.progress.days }));
  const editSaved = await author('Edit this section', { studyId: finished.progress.days[1].contentId });
  assert.equal(editSaved.json().result?.artifact?.kind, 'revision.diff.v1', editSaved.body);
  const savedEditReceipt = await call('POST', authoringThread + '/turns/' + editSaved.json().id + '/confirm',
    { confirmed: true, digest: editSaved.json().result?.artifact?.digest });
  assert.equal(savedEditReceipt.statusCode, 200, savedEditReceipt.body);
  assert.notEqual(savedEditReceipt.json().revisionId, finished.progress.days[1].revisionId);

  const scannedPageFiles = process.env.COWRITER_OCR_TEST_PAGES?.split('|');
  if (scannedPageFiles?.length === 2) {
    const ocrFlags = {
      EXTERNAL_SERVICES_ENABLED: 'true', STUDY_COWRITER_V2_OCR_ENABLED: process.env.COWRITER_OCR_REPLAY === 'true' ? 'false' : 'true',
      STUDY_COWRITER_V2_VISUAL_DERIVATIVES: 'true',
      AZURE_COWRITER_OCR_ENDPOINT: 'https://rooted-ai-components.cognitiveservices.azure.com',
    };
    const previousFlags = Object.fromEntries(Object.keys(ocrFlags).map(key => [key, process.env[key]]));
    Object.assign(process.env, ocrFlags);
    try {
      const ocrThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
      const sourceIds = [randomUUID(), randomUUID()];
      const startedAt = Date.now();
      for (const [index, fixture] of scannedPageFiles.entries()) {
        const uploaded = await call('POST', ocrThread + '/images', { id: sourceIds[index], name: 'Synthetic scanned notes.pdf',
          bytes: (await readFile(fixture)).toString('base64'), anchor: { kind: 'scanned_page', page: index + 1 } });
        assert.equal(uploaded.statusCode, 200, uploaded.body);
        if (process.env.COWRITER_OCR_REPLAY === 'true') {
          const line = index ? 'Ask how the group can offer steady support.' : 'Practice patient listening in hardship.';
          const ocr = { status: 'ready', model: 'recorded-synthetic-page', text: 'Synthetic Study Notes page ' + (index + 1) + '\nJohn 6:68\n' + line, partial: false };
          await admin.query("UPDATE cowriter_v2_sources SET manifest=jsonb_set(manifest,'{ocr}',$2::jsonb) WHERE id=$1",
            [sourceIds[index], JSON.stringify(ocr)]);
        } else assert.equal(uploaded.json().status, 'processing');
      }
      const threadId = ocrThread.split('/').at(-1)!;
      let manifestRows = [];
      for (let attempt = 0; attempt < 100; attempt++) {
        manifestRows = (await admin.query("SELECT manifest->'ocr' AS ocr FROM cowriter_v2_sources WHERE thread_id=$1 ORDER BY (manifest->'anchor'->>'page')::int",
          [threadId])).rows;
        if (manifestRows.every(row => row.ocr?.status !== 'processing')) break;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert.deepEqual(manifestRows.map(row => row.ocr?.status), ['ready', 'ready'], JSON.stringify(manifestRows));
      assert.match(manifestRows[0]!.ocr.text, /John 6:68/i);
      assert.match(manifestRows[1]!.ocr.text, /steady support/i);
      t.diagnostic('Synthetic OCR page processing ' + JSON.stringify({ ms: Date.now() - startedAt, models: manifestRows.map(row => row.ocr.model) }));
      const sendOcr = (text: string) => call('POST', ocrThread + '/turns', { id: randomUUID(), text, sourceIds });
      const memory = await sendOcr('Remember the two scanned pages');
      assert.equal(memory.json().result?.status, 'succeeded', memory.body);
      assert.deepEqual(memory.json().result.citations.map((entry: { locator: string }) => entry.locator),
        ['Scanned page 1 – OCR text', 'Scanned page 2 – OCR text']);
      const planned = await sendOcr('Create a plan from the scanned notes');
      assert.equal(planned.json().result?.artifact?.kind, 'plan.v1', planned.body);
      const draft = await sendOcr('Draft the plan at 08:00');
      assert.equal(draft.json().result?.artifact?.kind, 'draft.batch.v1', draft.body);
      const confirmed = await call('POST', ocrThread + '/turns/' + draft.json().id + '/confirm',
        { digest: draft.json().result.artifact.digest, confirmed: true, sourceUseConfirmed: true });
      assert.equal(confirmed.statusCode, 200, confirmed.body);
      for (let attempt = 0; attempt < 5; attempt++) await runStudyWorkflows(database, workflowRuntime);
      assert.ok(ocrGroundedGeneration, 'Both scanned pages reached the native generator');
      const completion = (await call('GET', ocrThread)).json().turns.at(-1).result.artifact.progress.days[0];
      assert.equal(completion.state, 'draft saved', JSON.stringify(completion));
      const saved = (await admin.query('SELECT source_snapshot FROM revisions WHERE id=$1', [completion.revisionId])).rows[0];
      assert.ok(saved.source_snapshot.length, JSON.stringify(saved));
      t.diagnostic('OCR-grounded native revision ' + completion.revisionId);
    } finally {
      for (const [key, value] of Object.entries(previousFlags)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }

  // A church above the old 200,000-token ceiling can still use its configured allowance.
  await admin.query('UPDATE provider_budgets SET charged_tokens=210000, monthly_limit=300000 WHERE church_id=$1', [graceId]);
  const allowanceThread = await call('POST', prefix + '/threads', {});
  assert.equal(allowanceThread.statusCode, 201, allowanceThread.body);
  const allowanceTurn = (text: string) => call('POST', prefix + '/threads/' + allowanceThread.json().id + '/turns', { id: randomUUID(), text });
  const aboveDefault = await allowanceTurn('Explain trust in prayer');
  assert.equal(aboveDefault.statusCode, 200, aboveDefault.body);

  await admin.query('UPDATE provider_budgets SET monthly_limit=250000 WHERE church_id=$1', [graceId]);
  const callsBeforeLimit = calls;
  const overConfigured = await allowanceTurn('Explain another aspect of trust in prayer');
  assert.equal(overConfigured.statusCode, 429, overConfigured.body);
  assert.match(overConfigured.body, /monthly allowance/);
  assert.equal(calls, callsBeforeLimit);

  await admin.query("UPDATE cowriter_daily_allowance SET requests=0, church_requests='{}'::jsonb WHERE day=(now() AT TIME ZONE 'UTC')::date");
  await admin.query('UPDATE provider_budgets SET charged_tokens=0 WHERE church_id=$1', [graceId]);
  const memoryThread = prefix + '/threads/' + (await call('POST', prefix + '/threads', {})).json().id;
  const memoryTurn = (text: string) => call('POST', memoryThread + '/turns', { id: randomUUID(), text });
  const oldestPlan = await memoryTurn('Plan three days');
  assert.equal(oldestPlan.json().result?.artifact?.kind, 'plan.v1', oldestPlan.body);
  for (let index = 0; index < 20; index++) {
    const aside = await memoryTurn('Earlier discussion ' + index);
    assert.equal(aside.statusCode, 200, aside.body);
  }
  const remembered = await memoryTurn('Return to the long-running plan');
  assert.equal(remembered.json().result?.status, 'succeeded', remembered.body);
  const memory = (await admin.query("SELECT result->'memory' AS memory FROM cowriter_v2_turns WHERE id=$1", [remembered.json().id])).rows[0]?.memory;
  assert.equal(memory?.version, 1);
  assert.ok(memory.turnIds.length && memory.throughOrdinal < remembered.json().ordinal);

  await admin.query("UPDATE auth_sessions SET mfa_verified_until=now()+interval '1 hour' WHERE user_id=$1", [actor]);
  const productionApp = await buildApp({ database, settings: { ...config(), production: true }, cowriterV2Model: model });
  try {
    const status = (church = graceId) => productionApp.inject({
      method: 'GET', url: `/v1/churches/${church}/cowriter-v2/status`, headers: { cookie: `gather_session=${tokens[actor]}` },
    });
    assert.equal((await status()).json().enabled, true);
    assert.equal((await status(riversideId)).statusCode, 404);
    await admin.query("UPDATE auth_sessions SET mfa_verified_until=now()-interval '1 minute' WHERE user_id=$1", [actor]);
    assert.equal((await status()).json().code, 'mfa_required');
  } finally { await productionApp.close(); }
});
