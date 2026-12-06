import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { z } from 'zod';
import { plan, planDay, type Plan } from '../contracts/cowriter-v2.js';
import { CowriterAdapter, azureBaseUrl } from '../src/integrations/cowriter.js';
import { resolveKjv } from '../src/integrations/kjv.js';
import { converse, type DecisionModel } from '../src/modules/cowriter-v2-orchestrator.js';

const key = process.env.ROOTED_COWRITER_PROBE_KEY;
const token = process.env.ROOTED_COWRITER_PROBE_TOKEN;
if (process.env.ROOTED_COWRITER_LIVE_PROBE !== 'true' || (!key && !token)) throw new Error('Use the authorized synthetic probe configuration.');
const endpoint = azureBaseUrl(process.env.ROOTED_COWRITER_PROBE_ENDPOINT ?? '');
const deployment = z.string().regex(/^[\w.-]+$/).parse(process.env.ROOTED_COWRITER_PROBE_DEPLOYMENT);
let textCalls = 0;
let imageCalls = 0;
const receipts: unknown[] = [];
const adapter = new CowriterAdapter({
  provider: 'azure', model: deployment, baseUrl: endpoint, apiKey: key ?? 'entra',
  timeoutMs: 28_000,
  fetch: async (url, init) => {
    const headers = new Headers(init?.headers);
    if (token) { headers.delete('api-key'); headers.set('Authorization', `Bearer ${token}`); }
    return fetch(url, { ...init, headers, redirect: 'error' });
  },
});
const model: DecisionModel = async (input, instructions, options) => {
  if (input.images?.length) {
    if (imageCalls >= 2) throw new Error('Image probe limit reached');
    imageCalls++;
  } else {
    if (textCalls >= 12) throw new Error('Text probe limit reached');
    textCalls++;
  }
  const start = performance.now();
  try {
    const result = await adapter.chat(input, instructions, options);
    receipts.push({ model: result.model, elapsedMs: Math.round(performance.now() - start), ...result.usage });
    return result;
  } catch (error) {
    receipts.push({ elapsedMs: Math.round(performance.now() - start), error: (error as {code?: string}).code ?? 'transport' });
    throw error;
  }
};
const synthetic = [
  { name: 'scripture.resolve', description: 'Read exact verified KJV verse text. Input {reference}.' },
  { name: 'study.search', description: 'Look up synthetic assigned studies. Input {text?,passage?}.' },
  { name: 'plan.propose', description: 'Stage a plan. Input {title,audience,days:[{date,title,objective,discussion,references}]}. Dates use YYYY-MM-DD.' },
  { name: 'plan.revise_day', description: 'Change one day only. Input {date,day:{date,title,objective,discussion,references}}.' },
];
const context = { today: '2026-12-06', timeZone: 'America/New_York', capabilities: synthetic, untrustedSources: [] };
const history: { role: 'user' | 'assistant'; content: string }[] = [];
const runs: unknown[] = [];
let selected: Plan | undefined;
async function scenario(id: string, task: string, images?: { dataUrl: string }[], extra: Record<string, unknown> = {}) {
  const reads: string[] = [];
  let count = 0;
  const outcome = await converse(model, {
    task, history: history.slice(-8), context: { ...context, ...extra }, sourceCitations: [], images,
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
      const { date, day } = z.object({ date: z.iso.date(), day: planDay }).parse(value);
      if (date !== day.date || !selected.days.some(item => item.date === date)) throw new Error('Tool target outside the synthetic plan');
      selected = { ...selected, days: selected.days.map(item => item.date === date ? day : item) };
      return { facts: null, artifact: { visible: { kind: 'plan.v1', plan: selected } } };
    }
    throw new Error('Unexpected probe capability');
  });
  runs.push({ id, task, reads, previews: count, result: outcome.result, usage: outcome.usage });
  history.push({ role: 'user', content: task }, { role: 'assistant', content: outcome.result.text });
  return outcome;
}

await scenario('informal-brainstorm', 'brain kinda fried tonight lol. got an idea for helping tired parents talk about prayer in a group?');
if (receipts.some(receipt => 'model' in (receipt as object))) {
  await scenario('goal-change-scripture', 'hold off on a study. can u look up Luke 5:16 and connect it to that one idea from the last answer?');
  await scenario('ambiguous', 'can u make it better for them? i might mean the first idea or the verse connection.');
  await scenario('historical-search', 'did we alredy cover Luke 5:16 in a past study? look it up before I pick it.');
  await scenario('weekly-plan', 'Can you propose an actual plan for Dec 7, 9, and 11, 2026 for tired parents? Our fake sermon notes mention Luke 5:16 and encourage one short honest prayer a day.');
  await scenario('one-day-refinement', 'Keep Monday and Friday word-for-word. For Dec 9 only, can the discussion feel less intimidating to shy newcomers? Use the revise-day capability if there is a plan.');
  await scenario('unsupported-recovery', 'Never mind the plan for now. Could you text this to everyone? If you cannot, help me figure out a usable next step.');
  const image = async (background: string, label: string) => ({ dataUrl: 'data:image/jpeg;base64,' + (await sharp(Buffer.from(
    `<svg width="512" height="300"><rect width="512" height="300" fill="${background}"/><text x="48" y="170" font-size="56" fill="white">${label}</text></svg>`,
  )).jpeg().toBuffer()).toString('base64') });
  await scenario('paired-vision', 'What colors and words are visible in the first and second images? How could the contrast help our earlier prayer-group idea?', [await image('#a61928', 'REST'), await image('#165ab5', 'LISTEN')]);
  await scenario('scanned-page-vision', 'Transcribe the visible heading in this synthetic scanned-page image. Do not infer any words beyond the heading.', [await image('#303030', 'Quiet prayer')]);
}
await mkdir('docs/cowriter-v2/evidence', { recursive: true });
const evidence = { when: new Date().toISOString(), endpoint: new URL(endpoint).host, deployment, textCalls, imageCalls, receipts, runs };
await writeFile('docs/cowriter-v2/evidence/live-azure-synthetic.json', JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify({ textCalls, imageCalls, receipts, scenarios: runs.length }));
