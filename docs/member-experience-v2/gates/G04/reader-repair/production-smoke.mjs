import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const mode = process.argv[2];
assert.ok(["preflight", "postdeploy"].includes(mode));
const origin = "https://rooted-together.com";
const church = "/api/v1/public/churches/victory-bc";
const study = "d5e1df8c-da19-4402-93e3-d385753bdc5c";
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const get = path => fetch(origin + path);
const home = await get(church + "/member-v2/homepage");
assert.equal(home.status, 200);
assert.match(home.headers.get("cache-control"), /no-store/);
const configuration = await home.json();
assert.equal(configuration.homepage.published, true);
assert.equal(configuration.homepage.availability.modules.studyReader, true);
const studyResponse = await get(church + "/studies/" + study);
assert.equal(studyResponse.status, 200);
const studySha256 = hash(await studyResponse.json());
const experience = await get(church + "/studies/" + study + "/experience");
assert.equal(experience.status, 200);
assert.match(experience.headers.get("cache-control"), /no-store/);
const references = (await experience.json()).references;
const reader = await get("/c/victory-bc/studies/" + study);
assert.equal(reader.status, 200);
const markup = await reader.text();
assert.match(markup, /study-page-enhanced/);
assert.doesNotMatch(markup.match(/<audio[^>]*aria-label="Study narration"[^>]*>/)?.[0] ?? '', /\ssrc=/);
const protectedApi = await get("/api/v1/admin/design-preview");
assert.equal(protectedApi.status, 401);
await protectedApi.body.cancel();
const report = {
  status: "PASS",
  checkedAtUtc: new Date().toISOString(),
  publicationVersion: configuration.homepage.publicationVersion,
  configurationVersion: configuration.homepage.availability.configurationVersion,
  homepageSha256: hash(configuration),
  studySha256,
  canonicalReader: reader.status,
  previewDenied: protectedApi.status,
  audioRequests: 0,
};
if (mode === "postdeploy") {
  const previous = JSON.parse(await readFile(new URL("production-preflight.json", import.meta.url)));
  assert.equal(report.homepageSha256, previous.homepageSha256);
  assert.equal(report.studySha256, previous.studySha256);
  const psalm = references.find(item => item.reference === "Psalm 23");
  const memory = references.find(item => item.reference === "John 15:11");
  assert.equal(references[0]?.reference, "Psalm 23");
  assert.equal(psalm?.verses?.length, 6);
  assert.equal(memory?.verses?.[0]?.number, 11);
  assert.match(memory.verses[0].text, /that my joy might remain in you/);
  assert.match(markup, /study-reader-sidebar/);
  assert.match(markup, /Psalm 23:1/);
  report.references = references.map(item => ({ reference: item.reference, verseCount: item.verses?.length ?? 0 }));
} else {
  report.unresolvedReferenceCount = references.filter(item => !item.verses?.length).length;
}
await writeFile(new URL(`production-${mode}.json`, import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
