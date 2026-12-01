import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const origin = 'https://rooted-together.com';
const churchPath = '/c/victory-bc';
const apiPath = '/api/v1/public/churches/victory-bc';
const baseline = JSON.parse(await readFile(new URL('production-preflight-smoke.json', import.meta.url)));
const response = await fetch(origin + apiPath + '/member-v2/homepage');
assert.equal(response.status, 200);
assert.match(response.headers.get('cache-control'), /no-store/);
const { church, theme, homepage } = await response.json();
assert.equal(church.slug, 'victory-bc');
assert.equal(theme.revisionId, baseline.publicHomepage.themeRevisionId);
assert.equal(homepage.published, true);
assert.ok(homepage.publicationVersion > baseline.publicHomepage.publicationVersion);
assert.deepEqual(homepage.availability.modules, { ...baseline.publicHomepage.availability.modules, studyReader: true });
assert.deepEqual(homepage.availability.games, baseline.publicHomepage.availability.games);

const archive = await fetch(origin + apiPath + '/studies');
assert.equal(archive.status, 200);
const publicationId = (await archive.json()).items?.[0]?.id;
assert.match(publicationId ?? '', /^[a-f0-9-]{36}$/i);
const experience = await fetch(origin + apiPath + '/studies/' + publicationId + '/experience');
assert.equal(experience.status, 200);
assert.match(experience.headers.get('cache-control'), /no-store/);
const dto = await experience.json();
assert.equal(dto.churchName, church.churchName);
assert.equal(dto.timeZone, church.timeZone);
assert.ok(Array.isArray(dto.references));
assert.equal(dto.shareAllowed, true);
const reader = await fetch(origin + churchPath + '/studies/' + publicationId);
assert.equal(reader.status, 200);
const markup = await reader.text();
assert.match(markup, /study-page-enhanced/);
assert.match(markup, /Save my place/);
const audioTag = markup.match(/<audio[^>]*aria-label="Study narration"[^>]*>/)?.[0];
assert.ok(audioTag);
assert.doesNotMatch(audioTag, /\ssrc=/);
const report = {
  status: 'PASS',
  checkedAtUtc: new Date().toISOString(),
  publicationVersion: homepage.publicationVersion,
  configurationVersion: homepage.availability.configurationVersion,
  canonicalStudy: churchPath + '/studies/' + publicationId,
  revisedReader: true,
  defaultAudioSource: false,
  audioRequests: 0,
  themeRevisionId: theme.revisionId,
};
await writeFile(new URL('pilot-activation.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
