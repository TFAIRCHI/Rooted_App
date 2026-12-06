import { timingSafeEqual } from 'node:crypto';
import { AzureCliCredential } from '@azure/identity';
import pg from 'pg';
import { startLocalIssuer } from '../src/auth/local-issuer.js';
import { buildApp } from '../src/app.js';
import { config } from '../src/infrastructure/config.js';
import { Database } from '../src/infrastructure/database.js';
import { migrate } from '../src/infrastructure/migrate.js';
import { graceId, seed } from '../src/infrastructure/seed.js';
import { runLocalWork } from '../src/workers/publication.js';
import { runStudyWorkflows } from '../src/modules/study-workflows.js';
import { runVideoSourceWork } from '../src/workers/video-source-worker.js';
import { validateVideoCandidates, type VideoAnalysisProvider } from '../src/integrations/video-transcript-analysis.js';
import { geminiYouTubeModel, type GeminiYouTubeConfig } from '../src/integrations/gemini-youtube-analysis.js';
import { lookupYoutubeVideo } from '../src/integrations/youtube-source.js';
import type { WorkflowRuntime } from '../src/modules/study-workflows.js';

if (process.env.NODE_ENV !== 'test' || process.env.GATHER_E2E !== 'true') throw new Error('The browser test server is restricted to the isolated test environment');
const clockToken = process.env.GATHER_E2E_CLOCK_TOKEN;
if (!clockToken || clockToken.length < 32) throw new Error('An isolated browser-clock token is required');
const migrationUrl = process.env.MIGRATION_DATABASE_URL;
if (!migrationUrl || !/^\/gather_e2e_[a-f0-9]{32}$/.test(new URL(migrationUrl).pathname) || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(migrationUrl).hostname)) throw new Error('Browser tests must use a uniquely named disposable loopback test database');
await migrate(migrationUrl);
await seed(migrationUrl);
const cowriterAudioFixture = process.env.ROOTED_COWRITER_V2_AUDIO_FIXTURE === 'true' && process.env.EXTERNAL_SERVICES_ENABLED === 'false';
if (cowriterAudioFixture) {
  const fixtureDatabase = new pg.Client({ connectionString: migrationUrl });
  await fixtureDatabase.connect();
  try {
    await fixtureDatabase.query(`INSERT INTO provider_budgets(church_id,monthly_limit,period,profile_version,profile,rights_confirmed,transcription_second_limit)
      VALUES($1,500000,to_char(now() AT TIME ZONE 'UTC','YYYY-MM'),'fixture','Evaluate with synthetic material.',true,180)
      ON CONFLICT (church_id) DO NOTHING`, [graceId]);
  } finally { await fixtureDatabase.end(); }
}
const settings = config();
const videoFixtures = process.env.STUDY_VIDEO_E2E_FIXTURES === 'true';
const liveVideo = process.env.STUDY_VIDEO_E2E_LIVE === 'true';
const googleToken = liveVideo ? process.env.ROOTED_URL_TEST_TOKEN : undefined;
const youtubeKey = liveVideo ? process.env.ROOTED_URL_TEST_METADATA_KEY : undefined;
delete process.env.ROOTED_URL_TEST_TOKEN;
delete process.env.ROOTED_URL_TEST_METADATA_KEY;
const googleProject = process.env.STUDY_VIDEO_E2E_GOOGLE_PROJECT;
if (liveVideo && (!videoFixtures || !googleToken || !googleProject)) throw new Error('Live video acceptance requires an isolated stack and Google test identity.');
const youtubeRuntime = liveVideo ? (): GeminiYouTubeConfig => ({
  project: googleProject!, location:'global', model:geminiYouTubeModel, accessToken:async()=>googleToken!,
}) : undefined;
const azureIdentity = liveVideo ? new AzureCliCredential() : undefined;
const workflowRuntime: WorkflowRuntime | undefined = azureIdentity ? () => ({
  provider:'azure', model:'gpt-5.6-luna', baseUrl:'https://rooted-ai-components.cognitiveservices.azure.com/openai/v1',
  fetch:async (url, options) => {
    const token=await azureIdentity.getToken('https://cognitiveservices.azure.com/.default');
    const headers=new Headers(options?.headers);
    headers.delete('api-key');
    headers.set('Authorization',`Bearer ${token.token}`);
    return fetch(url,{...options,headers});
  },
}) : undefined;
if (videoFixtures) {
  process.env.STUDY_VIDEO_ENABLED = 'true';
  process.env.STUDY_VIDEO_TRANSCRIPT_ENABLED = 'true';
  process.env.STUDY_VIDEO_PUBLISH_ENABLED = 'true';
  process.env.STUDY_VIDEO_TRANSCRIPT_KEY = Buffer.alloc(32, 23).toString('base64');
  if (liveVideo) process.env.STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED = 'true';
}
const database = new Database(settings.databaseUrl);
const issuer = await startLocalIssuer(4014);
let now = new Date();
const app = await buildApp({
  database, settings, clock: () => new Date(now), workflowRuntime,
  ...(cowriterAudioFixture ? { cowriterV2Audio: () => async () => ({
    normalizedText: 'Quiet prayer helps us listen.',
    cues: [{ startMs: 270, endMs: 1950, text: 'Quiet prayer helps us listen.' }],
  }) } : {}),
  ...(process.env.ROOTED_COWRITER_V2_FIXTURE === 'true' && process.env.GATHER_E2E === 'true' && process.env.EXTERNAL_SERVICES_ENABLED === 'false' ? {
    cowriterV2Model: async (input, _instructions, options) => {
      const text = JSON.stringify({ kind: 'respond', text: input.history.length
        ? 'For young adults, invite each person to share one honest prayer and one way to support someone this week.'
        : 'Start with honest prayer. Invite the group to bring one uncertainty before God together.' });
      if (options?.onText) {
        await options.onText(text.slice(0, 65));
        await new Promise(resolve => setTimeout(resolve, 1000));
        options.signal?.throwIfAborted();
        await options.onText(text.slice(65));
      }
      return { text, usage: { inputTokens: 80, outputTokens: 28 } };
    },
  } : {}),
  ...(videoFixtures ? {videoSourcesRuntime:{
    metadataConfigured:true,
    transcriptRuntime:()=>({baseUrl:'https://fixture.openai.azure.com/openai/v1',model:'isolated-browser-fixture',provider:'azure' as const}),
    youtubeRuntime,
  }} : {}),
});
app.post('/v1/__test/clock', async (request, reply) => {
  const supplied = request.headers['x-test-clock-token'];
  if (typeof supplied !== 'string' || Buffer.byteLength(supplied) !== Buffer.byteLength(clockToken) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(clockToken))) {
    return reply.code(403).send({ code: 'test_clock_forbidden' });
  }
  const value = (request.body as { now?: unknown })?.now;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return reply.code(422).send({ code: 'invalid_test_clock' });
  now = new Date(value);
  await runLocalWork(database, now);
  return { now: now.toISOString(), providerCalls: 'disabled' };
});
await app.listen({ port: 4102, host: '127.0.0.1' });
const fixtureVideoAnalyzer: VideoAnalysisProvider = {
  async analyze(cues, durationSeconds, beforeRequest) {
    await beforeRequest();
    await new Promise(resolve => setTimeout(resolve, 1800));
    const candidates = validateVideoCandidates(cues, [{
      firstCueId: 1, lastCueId: 2, evidenceCueIds: [1, 2],
      title: 'Turning to Jesus', summary: 'Peter turns to Jesus for words of life.',
      rationale: 'Supports reflection on where the disciples find hope.',
      spokenScriptureReferences: ['John 6:68'], inferredScriptureReferences: [], contextFlags: [], contextComplete: true,
    }], durationSeconds);
    return {analysis:{themes:['Trust in Christ'],summary:'Peter identifies Jesus as the source of life.',candidates,provenance:'authorized_transcript',model:'isolated-browser-fixture'},inputTokens:120,outputTokens:60};
  },
};
async function lookupTestVideo(id: string) {
  if (liveVideo && id === 'I7Yx0DPqT1E') {
    if (youtubeKey) return lookupYoutubeVideo(id, youtubeKey);
    return {
      title: 'Overflow | Pastor CT Townsend', channel: 'Victory Baptist Church', durationSeconds: 1710,
      thumbnailUrl: null, publishedAt: null, playbackAvailable: true, message: null, visibility: 'public' as const,
    };
  }
  return {
    title: id === 'videoTest01' ? 'Teaching fixture' : 'Supplemental fixture',
    channel: 'Fixture church', durationSeconds: 240, thumbnailUrl: null, publishedAt: null,
    playbackAvailable: true, message: null,
  };
}
let working=false;
const workflowTimer=setInterval(async()=>{
  if(working)return;
  working=true;
  try{
    await runStudyWorkflows(database,workflowRuntime);
    if (videoFixtures) await runVideoSourceWork(database, {
      lookup: lookupTestVideo,
      provider:fixtureVideoAnalyzer, transcriptKey:process.env.STUDY_VIDEO_TRANSCRIPT_KEY, youtubeRuntime,
    });
  }catch(error){console.error('Fixture workflow iteration failed',error instanceof Error?error.name:'unknown');}
  finally{working=false;}
},200);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(workflowTimer);
    await app.close();
    await database.close();
    issuer.close();
  });
}
console.log(`Isolated browser API :4102, OIDC :4014; ${liveVideo?'authorized live video and study inference':'external providers disabled'}`);
