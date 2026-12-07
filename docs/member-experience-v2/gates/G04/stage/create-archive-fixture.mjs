import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { check, fixtureLogin, grace, originalStudy, stageRequest } from "./stage-client.mjs";

const date = "2026-10-23";
const slotId = "8c82fd81-78e0-407d-a962-4b6ed8d73843";
const title = "Hope beside still waters";
const references = ["Psalm 23:1–3", "John 10:11"];
const publicPath = "/api/v1/public/churches/grace/studies";
const archive = await check(await stageRequest(publicPath), 200).then(response => response.json());
assert.deepEqual(archive.items.map(item => item.id), [originalStudy], "Expected the untouched G04 archive before adding the fixture");

const anna = await fixtureLogin("anna.contributor", "A");
const morgan = await fixtureLogin("morgan.admin", "D");
const workspace = await check(await morgan.request(`/api/v1/churches/${grace}/workspace`), 200)
  .then(response => response.json());
const slot = workspace.slots.find(item => item.localDate === date);
assert.ok(slot && slot.id === slotId && !slot.everPublished && slot.planId, "Expected the existing unpublished fixture slot");
const assigneeIds = [...new Set([...slot.assigneeIds, "anna.contributor"])];
if (!slot.assigneeIds.includes("anna.contributor")) {
  await morgan.command(`/slots/${slotId}`, {
    localDate: slot.localDate, localTime: slot.localTime, timeZone: slot.timeZone, assigneeIds,
  }, slot.etag, "PUT");
}
const plan = await check(await anna.request(`/api/v1/churches/${grace}/plans/${slot.planId}`), 200)
  .then(response => response.json());
let content = await anna.command(`/plans/${plan.id}/content`, { mode: "manual" }, plan.etag);
console.log(`Created synthetic draft ${content.id} on existing slot ${slotId}`);
const contentPath = `/content/${content.id}`;
content = await anna.command(contentPath + "/revisions", {
  baseRevisionId: content.headRevisionId,
  payload: {
    schemaVersion: 1, title, references,
    body: "Read Psalm 23:1–3. The shepherd leads his sheep to still waters and restores their souls.  Jesus describes himself as the good shepherd in John 10:11.",
    reflection: "Consider where you need rest and guidance this week.",
    discussionQuestion: "What would it look like to rest beside still waters this week?",
    application: "Set aside a few quiet minutes to read the passage again.",
    outboundPreview: "Fictional G04 local archive fixture.",
  },
}, content.etag);
content = await anna.command(contentPath + "/submit", {
  revisionId: content.headRevisionId, approverId: "morgan.admin",
  note: "Fictional G04 local archive fixture for browser verification.",
}, content.etag);
content = await morgan.command(contentPath + "/decisions", {
  revisionId: content.headRevisionId, expectedHash: content.head.hash,
  decision: "approve", reason: "Reviewed this isolated synthetic fixture.",
}, content.etag);
if (content.status === "approved") {
  content = await morgan.command(contentPath + "/publish", {
    revisionId: content.headRevisionId, approvalId: content.approvalId, destinationId: "web",
  }, content.etag);
}
assert.equal(content.status, "published");
const result = await check(await stageRequest(publicPath), 200).then(response => response.json());
assert.deepEqual(result.items.map(item => item.id), [content.livePublicationId, originalStudy]);
assert.equal(result.items[0].payload.title, title);
assert.deepEqual(result.items[0].payload.references, references);
const evidence = {
  createdAtUtc: new Date().toISOString(), slotId, date, assigneeIds, contentId: content.id,
  publicationId: content.livePublicationId, title, references,
  archive: result.items.map(item => ({ publicationId: item.id, publishedAt: item.publishedAt, references: item.payload.references })),
};
await writeFile(new URL("./archive-fixture.json", import.meta.url), JSON.stringify(evidence, null, 2) + "\n");
console.log(JSON.stringify(evidence));
