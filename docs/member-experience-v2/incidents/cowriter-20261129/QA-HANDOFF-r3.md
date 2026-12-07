# Independent R3 browser QA

PASS on2026-11-30 UTC04:52:02–04:52:46. One fresh real Chrome PDF/three-draft workflow, followed by read-only reopen/reload of that exact saved run. No fixture repairs were needed for R3. Earlier incident evidence remains unchanged.

Source `1f5fa13733bb7036a0e45c4076e9fefbcc0ed3a7`; direct restricted Docker inspect confirmed isolated API and worker image `sha256:944b4c550b7fe63cd192bb40661f0adfcd1159f13189bdfdfbbc4b2ec670d1fe`, tag `rooted-backend:fix-cowriter-schema-20261130-2`. Unchanged frontend `sha256:bb64021ca8fa85037b66874bda5fd2b89b2b9ab83da1b1c697852d76a4e7dec3`, tag `rooted-frontend:v2-g03-homepage-20261128-5`. RELEASE explicitly declared R3 stage READY before test. Frontend3334/API4505, preserved incident synthetic DB/network, fixture worker with providers disabled. Local fixture source now recursively rejects schema `oneOf` with HTTP400; this browser flow traversed that stricter model boundary.

Installed Google Chrome launched headless with a fresh browser context. Existing synthetic Anna authoring account signed in through the real demo-login UI. Actual file input loaded a newly generated selectable-text PDF, `synthetic-r3-john-316.pdf`, containing John3:16 and fictional R3 Cedar Group teaching notes. The unchanged PDF.js extraction path produced both the reference and fictional note in the actual returned workflow source. No frontend route interception or response mocking was used.

Observed real application requests:

| UI action | API result |
| --- | --- |
| Send new attached three-day request | POST study-workflows200, state `plan_queued` |
| Worker plan ready | `direction_review`,3 proposed days,0 drafts |
| Review agreed direction | POST workflow/plan200 |
| Confirm direction & generate3 drafts | POST workflow/confirm200 |
| Worker completion | `drafts_saved`,3 mapped drafts |

Workflow ID `f528ecc0-d389-4e34-85bf-20fd9a37cd8c`. Reload before confirmation preserved the same request and plan. After confirmation, exactly3 additional slots existed relative to the pre-request workspace snapshot; all3 mapped contents had populated title, body, reflection, discussionQuestion, application and references, status `draft`, approvalId null, livePublicationId null. Actual UI displayed `All study days saved` and3 links, without an alert. No browser page errors or workflow500 responses.

A fresh Chrome context then selected the same existing conversation through the real previous-conversation menu and reloaded. Completion persisted; API again reported `drafts_saved`,3 drafts, null approvals and publications. This continuation made zero workflow POSTs and no browser page errors. It did not regenerate anything.

Commands run from the isolated worktree:

```text
node docs/member-experience-v2/incidents/cowriter-20261129/provider-r3/qa/browser-pass.mjs
node docs/member-experience-v2/incidents/cowriter-20261129/provider-r3/qa/reload-existing.mjs
docker inspect rooted-cowriter-20261129-api rooted-cowriter-20261129-worker rooted-cowriter-20261129-frontend --format '{{.Name}} imageId={{.Image}} configuredImage={{.Config.Image}}'
```

Evidence under `provider-r3/qa/`: `browser-result.json` PASS, `finish-existing-result.json` PASS, scripts, synthetic PDF, and3 screenshots. Screenshots `01-pdf-plan.png`, `02-three-private-drafts.png`, `03-reloaded-private-drafts.png` were each directly opened using view_image and inspected. They show accepted attachment and fixture plan, completed drafts, and persistent completion respectively. This is focused workflow inspection, not broad visual regression approval.

Provider output is deterministic synthetic fixture material; dates2027-01-25/27/29 and theme `Fixture: honest faith` are not evidence of live AI date interpretation or teaching quality. This QA made no provider requests, cloud changes, production writes, owner-data/session access, role changes, source changes, publication, scheduling, or outbound notification. Cached legacy request normalization remains covered by parent's actual-image unit checks; QA did not mutate database requests to simulate failure. Production release/smoke and actual owner retry are outside this result.
