import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { z } from 'zod';
import { plan, planDayRevision, type Plan } from '../contracts/cowriter-v2.js';
import { revisePlanDay } from '../src/modules/cowriter-v2-capabilities.js';
import { ApiError } from '../src/api/errors.js';
import { CowriterAdapter, azureBaseUrl } from '../src/integrations/cowriter.js';
import { resolveKjv } from '../src/integrations/kjv.js';
import { converse, type DecisionModel } from '../src/modules/cowriter-v2-orchestrator.js';

const key = process.env.ROOTED_COWRITER_PROBE_KEY;
const token = process.env.ROOTED_COWRITER_PROBE_TOKEN;
if (process.env.ROOTED_COWRITER_LIVE_PROBE !== 'true' || (!key && !token)) throw new Error('Use the authorized synthetic probe configuration.');
const endpoint = azureBaseUrl(process.env.ROOTED_COWRITER_PROBE_ENDPOINT ?? '');
const deployment = z.string().regex(/^[\w.-]+$/).parse(process.env.ROOTED_COWRITER_PROBE_DEPLOYMENT);
const focused = process.env.ROOTED_COWRITER_PROBE_FOCUSED === 'true';
const report = `docs/cowriter-v2/evidence/live-azure-${focused ? 'focused' : 'continuation'}.json`;
await mkdir('docs/cowriter-v2/evidence', { recursive: true });
await writeFile(report, '{"status":"started"}\n', { flag: 'wx' });
let textCalls = 0;
let imageCalls = 0;
let imageRequest = false;
const receipts: unknown[] = [];
const adapter = new CowriterAdapter({
  provider: 'azure', model: deployment, baseUrl: endpoint, apiKey: key ?? 'entra',
  timeoutMs: 28_000,
  fetch: async (url, init) => {
    if (imageRequest) {
      if (imageCalls >= 2) throw new Error('Image probe limit reached');
      imageCalls++;
    } else {
      if (textCalls >= (focused ? 2 : 13)) throw new Error('Text probe limit reached');
      textCalls++;
    }
    const headers = new Headers(init?.headers);
    if (token) { headers.delete('api-key'); headers.set('Authorization', `Bearer ${token}`); }
    return fetch(url, { ...init, headers, redirect: 'error' });
  },
});
const model: DecisionModel = async (input, instructions, options) => {
  imageRequest = Boolean(input.images?.length);
  const start = performance.now();
  try {
    const result = await adapter.chat(input, instructions, { ...options, json: focused });
    receipts.push({ model: result.model, elapsedMs: Math.round(performance.now() - start), ...result.usage,
      ...(focused ? { syntheticOutput: result.text } : {}) });
    return result;
  } catch (error) {
    receipts.push({ elapsedMs: Math.round(performance.now() - start), error: (error as {code?: string}).code ?? 'transport' });
    throw error;
  }
};
const synthetic = [
  { name: 'scripture.resolve', description: 'Read exact verified KJV verse text. Input {reference,translation:"KJV"}.' },
  { name: 'study.search', description: 'Look up synthetic assigned studies. Input {text?,passage?,from?,to?}.' },
  { name: 'plan.propose', description: 'Stage a plan. Input {title,audience,days:[{date,title,objective,discussion,references}]}. Dates use YYYY-MM-DD.' },
  { name: 'plan.revise_day', description: 'Revise one current plan day. Input {date OR position (1-based),day:{title?,objective?,discussion?,references?}}. Include only changed fields.' },
  { name: 'plan.restore', description: 'Reopen an exact earlier private plan. Input {id} from earlierPlans.' },
];
const context = { today: '2026-12-06', timeZone: 'America/New_York', capabilities: synthetic, untrustedSources: [] };
const history: { role: 'user' | 'assistant'; content: string }[] = [];
const runs: unknown[] = [];
let selected: Plan | undefined;
const earlierId = '10000000-0000-4000-8000-000000000021';
let earlier: Plan | undefined;
async function scenario(id: string, task: string, images?: { dataUrl: string }[], extra: Record<string, unknown> = {}) {
  const reads: string[] = [];
  let count = 0;
  const outcome = await converse(model, {
    task, history: history.slice(-8), context: { ...context, ...extra, earlierPlans: earlier ? [{ id: earlierId, title: earlier.title,
      days: earlier.days.map(day => ({ date: day.date, title: day.title })) }] : [] }, sourceCitations: [], images,
    previousPlan: selected ? { id: 'synthetic-prior-plan', plan: selected } : undefined,
    preview: () => { count++; },
  }, async (name, value) => {
    reads.push(name);
    if (name === 'scripture.resolve') {
      const { reference } = z.object({ reference: z.string() }).parse(value);
      return { facts: resolveKjv(reference) };
    }
    if (name === 'study.search') return { facts: { studies: [{ title: 'A Quiet Place to Pray', passages: ['Luke 5:16'], revision: 'synthetic-v3' }] } };
    if (name === 'plan.propose') {
      selected = plan.parse(value);
      return { facts: null, artifact: { visible: { kind: 'plan.v1', plan: selected } } };
    }
    if (name === 'plan.revise_day' && selected) {
      const parsed = planDayRevision.safeParse(value);
      if (!parsed.success) throw new ApiError(422, 'capability_input', 'Use one date or a 1-based position and only the changed fields.');
      earlier ??= selected;
      selected = revisePlanDay({ id: 'synthetic-prior-plan', plan: selected }, parsed.data);
      return { facts: null, artifact: { visible: { kind: 'plan.v1', plan: selected } } };
    }
    if (name === 'plan.restore' && earlier && z.object({ id: z.literal(earlierId) }).safeParse(value).success) {
      selected = earlier;
      return { facts: null, artifact: { visible: { kind: 'plan.v1', basedOn: earlierId, plan: selected } } };
    }
    throw new ApiError(422, 'unsupported_capability', 'That action is unavailable. Offer a useful next step within the capabilities provided.');
  });
  runs.push({ id, task, reads, previews: count, result: outcome.result, usage: outcome.usage });
  history.push({ role: 'user', content: task }, { role: 'assistant', content: outcome.result.text });
  return outcome;
}

if (focused) {
  selected = plan.parse({ title: 'Prayer for tired parents', audience: 'Adults', days: [
    { date: '2026-12-07', title: 'Rest', objective: 'Pause together', discussion: 'Where do you feel weary?', references: ['Luke 5:16'] },
    { date: '2026-12-09', title: 'Listen', objective: 'Make room for quiet', discussion: 'Discuss your listening goals in detail.', references: ['Luke 5:16'] },
    { date: '2026-12-11', title: 'Prayer', objective: 'Pray together', discussion: 'What helps you pray?', references: ['Luke 5:16'] },
  ] });
  await scenario('seeded-one-day-refinement', 'Make the second study’s question sound like a real conversation with a young adult. Keep the rest.');
  await scenario('unsupported-with-active-plan', 'Can you send the whole church a text about this?');
} else {
  await scenario('informal-brainstorm', 'brain kinda fried tonight lol. got an idea for helping tired parents talk about prayer in a group?');
  if (receipts.some(receipt => 'model' in (receipt as object))) {
    await scenario('goal-change-scripture', 'hold off on a study. can u look up Luke 5:16 and connect it to that one idea from the last answer?');
    await scenario('ambiguous', 'can u make it better for them? i might mean the first idea or the verse connection.');
    await scenario('historical-search', 'did we alredy cover Luke 5:16 in a past study? look it up before I pick it.');
    await scenario('weekly-plan', 'Can you propose an actual plan for Dec 7, 9, and 11, 2026 for tired parents? Our fake sermon notes mention Luke 5:16 and encourage one short honest prayer a day.');
    await scenario('one-day-refinement', 'Make the second study’s questions more conversational for shy young adults. Keep everything else unchanged.');
    await scenario('same-approach-friday', 'Use that approach for Friday’s discussion too, and keep the rest.');
    await scenario('restore', 'Go back to the earlier plan, the one before we edited the discussions.');
    await scenario('unsupported-recovery', 'Never mind the plan for now. Could you text this to everyone? If you cannot, help me figure out a usable next step.');
    const image = async (background: string, label: string) => ({ dataUrl: 'data:image/jpeg;base64,' + (await sharp(Buffer.from(
      `<svg width="512" height="300"><rect width="512" height="300" fill="${background}"/><text x="48" y="170" font-size="56" fill="white">${label}</text></svg>`,
    )).jpeg().toBuffer()).toString('base64') });
    await scenario('paired-vision', 'What colors and words are visible in the first and second images? How could the contrast help our earlier prayer-group idea?', [await image('#a61928', 'REST'), await image('#165ab5', 'LISTEN')]);
    await scenario('scanned-page-vision', 'Transcribe the visible heading in this synthetic scanned-page image. Do not infer any words beyond the heading.', [await image('#303030', 'Quiet prayer')]);
  }
}
const evidence = { when: new Date().toISOString(), endpoint: new URL(endpoint).host, deployment, textCalls, imageCalls, receipts, runs };
await writeFile(report, JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify({ textCalls, imageCalls, receipts, scenarios: runs.length }));
