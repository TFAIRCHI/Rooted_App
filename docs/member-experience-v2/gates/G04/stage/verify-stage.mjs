import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { backend, check, fixtureLogin, frontend, grace, originalStudy, riverside, stageRequest } from "./stage-client.mjs";

const deadline = Date.now() + 30_000;
async function ready(origin, path) {
  while (true) {
    try {
      return await check(await fetch(origin + path, { signal: AbortSignal.timeout(3_000) }), 200);
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

const health = await ready(backend, "/health/ready").then(response => response.json());
assert.equal(health.tenantIsolation, "enforced");
assert.equal(health.schema, "current");
await ready(frontend, "/c/grace");
const studyPath = `/api/v1/public/churches/grace/studies/${originalStudy}`;
const study = await check(await stageRequest(studyPath), 200).then(response => response.json());
assert.equal(study.id, originalStudy);
assert.ok(study.payload.references.includes("John 6:68"));
await check(await stageRequest(`/c/grace/studies/${originalStudy}`), 200);
const homepage = await check(await stageRequest("/api/v1/public/churches/grace/member-v2/homepage"), 200)
  .then(response => response.json());
assert.equal(homepage.homepage.published, true);
assert.equal(homepage.homepage.availability.modules.studyReader, false);
await check(await stageRequest(studyPath + "/experience"), 404);
await check(await stageRequest(studyPath.replace("/grace/", "/riverside/")), 404);

const morgan = await fixtureLogin("morgan.admin", "D");
const workspace = await check(await morgan.request(`/api/v1/churches/${grace}/member-v2/homepage/access`), 200)
  .then(response => response.json());
assert.equal(workspace.canConfigure, true);
assert.equal(workspace.canPublish, true);
await check(await morgan.request(`/api/v1/churches/${riverside}/member-v2/homepage/access`), 404);
const providers = await check(await morgan.request(`/api/v1/churches/${grace}/providers/status`), 200)
  .then(response => response.json());
assert.equal(providers.externalServicesEnabled, false);
assert.deepEqual(providers.connections, []);
for (const key of ["openai", "transcription", "twilio"]) assert.equal(providers[key].configured, false);
const audio = await check(await stageRequest(studyPath + "/audio"), 503);
const audioError = await audio.json();
assert.match(JSON.stringify(audioError), /SPEECH_UNAVAILABLE/i);

const evidence = {
  verifiedAtUtc: new Date().toISOString(), frontend, backend, health, originalStudy,
  legacyReader: 200, studyReaderFlagBeforeQa: false, experienceBeforeQa: 404,
  unauthorizedTenant: 404, morganCanConfigureAndPublish: true, providers,
  unconfiguredAudioStatus: audio.status,
};
await writeFile(new URL("./stack-preflight.json", import.meta.url), JSON.stringify(evidence, null, 2) + "\n");
console.log(JSON.stringify(evidence));
