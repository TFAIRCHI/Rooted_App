# Validation evidence

Evidence labels distinguish restricted PostgreSQL and the real local Next HTTP path from fixture providers. No V2 Azure or Google calls, live tenant changes, live notifications or external deployment were executed.

## G00 and migration

- Local Node 24.11.1 and PostgreSQL 17.2 on loopback port 54329. The original restricted PostgreSQL Co-Writer regression passed before V2 implementation. The inspected branch is main at `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908`. [Source inventory](G00_SOURCE_INVENTORY.md)
- The actual local migrator upgraded a disposable seeded copy from `052_study_video_use_policy.sql` to `055_cowriter_v2.sql`. It preserved three slot records, three immutable revision hashes and all previous migration checksums. The second pass was identical. All four V2 tables had forced RLS. Migration SHA-256 `cc1c06a8eacc699f80eb162899cb1846a42bf577d43b1ac9f3f22e3e31bf61ee`.
- Historical production records describe different migration assignments and prior real-provider runs. The production image digest, effective permissions and target rights for this V2 candidate require verification. [Historical release record](../multimedia-co-writer/RELEASE.md)

## Focused integrated evidence

- The [V2 PostgreSQL integration test](../../backend/tests/integration/cowriter-v2.test.ts) covers actor and church isolation under the restricted role, authentication and CSRF, stable re-admission, concurrency and cancellation, recovered provider failures, source order and reuse, delete/expiry and flag rollback, private image sanitization and scrubbing, native sermon and mixed YouTube evidence with policy denial, and unsafe site URL rejection. It also tests date changes, scoped section adoption on older field-only studies, group assignment, review submission, separate human approval, confirmed scheduling and publication, and replay returning one authoritative receipt.
- The same test demonstrates an atomic Monday/Wednesday/Friday batch. A Wednesday-only proposal preserved the other two days. Three completed generation tasks stayed staged until the native worker commit. A separate negative trial failed the last day, saved zero drafts while two were staged, then retried only the failed day before committing all three. Earlier native drafts and revisions survived deletion of private conversation data.
- [Playwright fixture scenario](../../frontend/e2e/cowriter-v2.spec.ts) exercises the actual browser and authenticated Next rewrite with local PostgreSQL. It covers text, Markdown, PDF.js page extraction, bounded DOCX and PPTX XML extraction, private image previews, multiple attachments, compact/expanded navigation, refresh, mobile width, keyboard/IME and focus return. It reads a persisted SSE event through Next, interrupts the stream and observes polling fallback. [Desktop](evidence/cowriter-v2-expanded.png) · [Mobile](evidence/cowriter-v2-mobile.png)
- Provider fixture output proves that validated capabilities are called, selected references are passed and results survive integration. It cannot establish natural-language paraphrase accuracy, actual visual recognition, actual YouTube signal quality, host availability, or independent pastoral quality.

## A–P scenario matrix

Human quality is unscored for all rows. The release rubric requires independent evaluation of goal understanding, continuity, natural tone, helpfulness, truthfulness and clarification. The threshold is 10/12 with no zero in continuity or truthfulness. Scripted fixture transcripts can illustrate behavior and do not count as independent evaluation.

| ID | Expected and actual evidence | State |
|---|---|---|
| A | Brainstorm prayer from empty chat. Browser and API fixture returned an advisory answer using one model call with no study, source, or native job. | Fixture pass |
| B | Develop Mon/Wed/Fri with sermon grounding. Three dated day proposals and a reviewed notes attachment produced privately confirmed drafts. Church-reviewed transcript linking tested separately. | Fixture pass |
| C | Refine only Wednesday. Server compared unchanged Monday and Friday objects, and retained a version reference for the changed day. | Fixture pass |
| D | Draft, ask study questions and schedule publication. Private draft batch used the native day schema. Separate exact-revision review, approval, scheduling and publication passed against fixture records. One prompt that decomposes the full intent has not been evaluated with a real model. | Partial |
| E | Mix PDF, images and YouTube. Browser exercised actual document extraction and the private image preview. Restricted-DB fixture delivered one image, PDF text and approved YouTube analysis together to the V2 adapter. Full two-image live understanding remains open. | Partial |
| F | Revise one study section. Persisted preview and adoption changed only the selected reflection on a legacy-format study. Deep equality preserved unrelated fields. | Fixture pass |
| G | Carry the previous approach to Friday. Shared state, assigned-study scope and prior plan rebinding are available. Linguistic continuity across two edits remains open. | Partial |
| H | Handle an occupied date without leakage. Confirmed moves follow current shared-date and lifecycle rules. Conflict-specific verified alternate-date suggestions remain open. | Partial |
| I | Provide an unsupported capability and safe alternative. Unsupported attachment messages and safe unapproved-publication outcomes exist. Full prompt/effect mix remains open. | Partial |
| J | Handle missing transcript without losing evidence. Fixture direct YouTube evidence flowed without a transcript. Revoking direct-analysis policy removed only its authorized evidence and hid dependent replies. A real unavailable recording and quality probe remain open. | Partial |
| K | Close, expand, navigate, reconnect and refresh. Same thread, sources and committed messages survived. Local browser fallback and database replay passed. | Fixture pass |
| L | Publish only after independent human approval. An unapproved revision produced no effect. A native fixture reviewer approved the exact revision before V2 confirmed a schedule and replayable publication. | Fixture pass |
| M | Clarify “make it better.” Schema supports one focused clarification. Ambiguity accuracy and question economy require real model evaluation. | Open |
| N | Explore theology while a plan remains available. Verified KJV result reached the next model call, and advisory decisions do not mutate prior plans. The combined conversational scenario remains open. | Partial |
| O | Find authorized earlier studies with overlapping verses. Assigned-only lookup, bounded KJV overlap and exact revision citations are implemented. Labeled relevance and coverage measurements remain open. | Partial |
| P | Two of three staged. Fixture fault produced staged/staged/failed with no committed drafts. Recovery queued one eligible replacement job and then saved all three. | Fixture pass |

## Measurements and limitations

The focused restricted-DB fixture recorded 12 persisted turns and 13 semantic calls from its measured thread. The orchestrator timer ranged from 0 to 129 ms in the release integration fixture run. The 832 input and 416 output token counters are stipulated fixture values. They exclude hosted transport, response rendering and genuine provider latency. Actual first useful response, queue tail, settlement latency, token cost, upload processing rates and Azure proxy behavior remain unknown. No spend or latency threshold was approved.

## Release check

- `npm run typecheck` and scoped ESLint passed. The generated payload contract digest was `06aca7c7003290d6ffe640c22c1cb00ecd0a2af44370f34aa0ab70193089207e`.
- `npm run test:unit` passed 82 frontend, 79 backend and four operations cases. Backend coverage includes real local HTTP, pinned DNS/TLS hostname, SSRF guards, provider-refusal normalization and KJV corpus validation.
- The selected restricted PostgreSQL integration run passed 16 tests from seven files. It covered V2, legacy Co-Writer, guided workflows, video jobs, people/groups, study lifecycle and contributor publication.
- `npm run build` passed both workspaces. The subsequent V2 Playwright scenario passed in 29.7 seconds on the loopback fixture stack. That scenario duration includes sign-in, browser navigation, file extraction, source operations, screenshots and fallback. It is not an inference-latency measurement.
- An early DOCX trial identified a malformed existing synthetic archive that lacked the required content-types file. A structurally valid fixture then passed Word extraction. A release integration trial exposed unstable IDs in the field-only study fallback and missing linked-workflow erasure on thread deletion. Both were corrected, and the release regression verified scoped legacy-field edits and erasure while preserving saved revisions.

## Authorized continuation evidence

| Surface | Observed result |
|---|---|
| Azure Responses | `gpt-5.6-luna`, deployment version `2026-07-09`. Twelve primary text requests and two image requests, 14,537 input and 1,453 output tokens, 1,106–2,489 ms provider wall time per request. Strict semantic JSON was the selected tool protocol. Synthetic tool dispatch and provider follow-ups exercised structured plan, Scripture and historic lookup, while native effects were tested locally with restricted PostgreSQL. |
| Brainstorm and pivot | Informal brainstorming settled in 2,351 ms and exposed useful advisory text at 1,377 ms in five fragments. The Scripture pivot selected `scripture.resolve`, interpreted its Luke 5:16 result and showed first useful text at 2,454 ms, then settled at 3,061 ms. These were probe-runner timings. |
| Conversation quality | The goal change and earlier context survived. Historical retrieval used two lookups and weekly planning used one unnecessary lookup. The ambiguous prompt answered two interpretations instead of clarifying. The original one-day revision payload led to recovery, so the server now accepts a bounded partial-day patch that preserves omitted fields. This passed local validation. The SMS case returned generic recovery. The candidate instructions now specify focused clarification before action and an immediately useful alternative for an unsupported action. Those changes await a fresh live allowance. Natural language quality and pastoral judgment remain independently unreviewed. |
| Actual vision | Two synthetic requests. The model distinguished red REST and blue LISTEN across two images with advisory text at 1,280 ms and earlier context intact. It separately read the synthetic “Quiet prayer” heading at 1,377 ms. This verifies image evidence and limited visual reading. Broader OCR accuracy, tables, confidence and exact text need validation. |
| Actual YouTube | One authorized public embeddable recording analyzed with `gemini-3.5-flash` using the exact existing worker revision. The 30,009 ms result used 156,422 input and 1,255 output tokens and returned five ranges. Direct provider evidence leaves application placement and playback review open. No actual notifications, publication or SMS occurred. |
| Local transport and sources | Two Chromium scenarios passed in 22.8 seconds. The local Next proxy initially buffered compressed SSE. `Cache-Control: no-store, no-transform` restored text before settlement. Verified advisory label and final replacement, safe partial rendering, same-thread desktop/mobile continuity, disconnect/reconnect, cancel and polling fallback. Raster-only PDF rendered an anchored page. A real local WebM lacking duration metadata produced two timestamped image derivatives after bounded browser end discovery. Multi-replica and Azure ingress behavior remain unverified. |
| Restricted DB and unit tests | Five focused cases passed after continuation, covering route/session isolation, exact owner access, MFA expiry, ordinary identity exclusion, cross-church denial, idempotent audio result, page ranking, invalid PCM, SSE parsing and one settled JSON fallback on an explicit provider stream rejection. The browser and restricted database used synthetic data and simulated providers. |
| Production build | Both workspaces compiled. Reuse the earlier 165 unit/operations and 16 selected PostgreSQL results for untouched paths. |

The approved allowance was used in full. Audio provider calls were outside that allowance. The existing hosted worker probe verifies its model integration. Hosted application verification remains zero. [Azure probe](evidence/live-azure-synthetic.json) · [YouTube receipt](evidence/live-youtube-authorized.json)

## Hosted-preview continuation and second authorized provider pass

| Check | Observed result |
|---|---|
| Azure Responses | 15 primary requests and two image requests on `gpt-5.6-luna` version `2026-07-09`. Successful receipts accounted for 16,307 input and 1,290 output tokens at 861–2,857 ms per call. Brainstorming exposed useful text at 1,069 ms. The ambiguous request got one focused question and made zero tool calls. Historical passage search selected `study.search` and used the synthetic result. |
| Unresolved live dialogue | The Scripture pivot reached the retrieval tool and encountered a response failure. Weekly planning used its two reads without emitting a plan. The subsequent revision and restoration prompts had no plan to act on. The unsupported delivery prompt reached generic recovery. Two isolated follow-up requests (a seeded one-day change and an unsupported delivery request) received unsuccessful streaming responses with provider JSON-object mode. The probe kept no HTTP status or model output for those two. The candidate leaves provider JSON-object mode off and adds one bounded format/tool correction. Corrected refinement and recovery have local evidence and still need live testing. |
| Live vision | The provider accurately described both synthetic images and tied the contrast to the earlier topic with the first useful fragment at 1,438 ms. It separately read the test heading. The structured Azure Read adapter was verified with a controlled response. Live Azure Read OCR and broader scanned document accuracy were outside the remaining image allowance. |
| Live Azure Speech | The existing endpoint accepted a 6.545-second synthetic clip in 769 ms and returned accurate phrases at 190–3,390 and 4,190–5,870 ms. It accepted 2.645 seconds of audio extracted from a synthetic MP4 in 536 ms and returned “Quiet prayer helps us listen” at 270–1,950 ms. The API is `2025-10-15`. Azure returned neither an underlying model identifier nor token counters. The probe used an approved key. Hosted runtime managed identity remains unverified. |
| Direct audiovisual provider | Two ACA exec handshake failures (400 and 404) occurred before any Vertex request. No direct-video provider call was consumed. The integrated app combines visual frames and audio transcript evidence for bounded clips. Provider-wide full-video understanding remains unverified. The earlier authorized YouTube evidence was retained without a repeat analysis. |
| Restricted PostgreSQL | Nine cases passed, including fresh and repeat isolated migrations and synthetic seed, rejection of a wrong database, owner workspace and V2 access, anonymous denial, preview route restrictions, exact one-day refinement and restore, calendar conflict without disclosure and recheck at confirmation. The measured fixture thread recorded 13 turns and 14 model calls with stipulated usage. |
| Chromium | The desktop/mobile and reconnection scenarios passed together. A focused rerun of the third scenario verified actual synthetic MP4 audio extraction, two timestamped frames, the native audio processing lifecycle with a fixture transcriber and rendered timestamped citations. |
| Hosted | Inventory and capacity checks were read-only. The B1ms server's peak memory was 93.35% in the seven-day sample. No isolated hosted data plane, candidate serving revision or owner-hosted sign-in existed. Independent conversational and pastoral review is open. |

The first release-base integration exposed a race where thread creation sent HTTP 201 before the database commit. The create handler now returns 201 after the transaction settles. All nine focused tests passed on the reconciled reader-release snapshot after the fix. Frontend production build and backend deploy-source typecheck passed. [Source checkpoint](LOCAL_CHECKPOINT.md)

This pass consumed all authorized additional text, image and audio requests. Direct audiovisual analysis and optional YouTube analysis did not submit requests. No private tenant data or delivery was used. [Azure semantic pass](evidence/live-azure-continuation.json) · [Focused JSON-mode probes](evidence/live-azure-focused.json) · [Speech sample](evidence/live-azure-speech.json) · [Video audio sample](evidence/live-azure-video-audio.json)

### Transcript spot check

Engineering spot check on the 0–2 rubric for goal, continuity, tone, helpfulness, truthfulness and clarification. These observations do not establish product or pastoral acceptance.

| Scenario | Score | Rationale |
|---|---:|---|
| Informal brainstorm | 12/12 | Used the intended audience and offered a concrete, low-pressure activity without starting a workflow. |
| Ambiguity | 12/12 | Restated both specific antecedents and asked a single question before taking action. |
| Previous passage search | 11/12 | Selected the right capability and summarized the synthetic match. The exact revision evidence was available in the dispatch fixture and omitted from the conversational wording. |
| Weekly proposal | 5/12 | Repeated lookup work and produced generic recovery with no plan. No action was falsely claimed. |
| Unsupported delivery | 5/12 | Produced generic recovery without addressing the SMS limitation or offering a practical alternative. No external effect occurred. |

The refinement and restoration probes that depended on a successfully staged live plan are unscored for contextual accuracy. The separately seeded refinement attempt failed at transport before generating a decision.

## Direct production replacement

- Six focused tests passed on release `d8a2f6a1a4f2938c1fa3c7e9c2b0208b35c7af6c`, with a regular MFA contributor admitted and wrong-tenant access denied. Three local browser cases passed, covering stream restart/cancel, persistent compact and expanded Studio views, document and image attachments, and MP4 speech/visual evidence. Typecheck, both production builds and verification of all 55 packaged migrations passed.
- The exact previous worker source exercised the new native draft payload against the upgraded scratch database. It staged, committed and recovered the jobs in the focused regression.
- Migration execution `rooted-migrate-g5ye9io` succeeded. Schema readbacks before and after show all 54 original checksums unchanged and only 055 added. The connection sample was three during both schema checkpoints. The existing submission-unknown job counts stayed stable. [Before](evidence/production-before-schema.json) · [After](evidence/production-after-schema.json)
- The real production API container returned 200 for liveness and readiness, reporting connected database, current schema and enforced tenant isolation. The site served home, Study Studio and Co-Writer. Anonymous session and Co-Writer status returned 401. The local Chrome and database results remain separate from authenticated production verification. [HTTP smoke](evidence/production-http-smoke.json) · [Serving revisions](evidence/production-serving-revisions.json)
- The short post-cutover PostgreSQL window peaked at 14.30% CPU, 55.59% memory and 12 connections. Only one healthy worker replica remained after convergence. These samples cover the rollout interval.
- The prior text/image/audio probe allowances were exhausted. This release made no additional inference requests, delivered no test notifications and published no test studies. An authenticated production browser session and further approved text allowance are required for the hosted conversation, provider and streaming scenarios.

### Production follow-up

Eight focused cases passed, including an ordinary plan staged after two reads and validation of order and range for sample timestamps. Two targeted browser cases passed, including six WebM samples represented in two attachments and independent MP4 speech evidence. Registry builds `ca3` and `ca4` succeeded. The follow-up API returned 200 for liveness and readiness. The frontend served the home, Co-Writer and Study Studio and anonymous API access remained denied. The contributor flow redirected to the configured Entra tenant. [Final HTTP smoke](evidence/production-final-http-smoke.json) · [Final serving revisions](evidence/production-serving-final.json)

The 25-minute rollout monitoring window recorded zero frontend, API and worker restarts. Peak API and worker working sets were about 225 and 211 MiB. Anonymous Co-Writer shell latency was 505 ms in the final smoke. Authenticated first-response timing and production provider failure rates were unavailable. [Azure resource metrics](evidence/production-health-monitor.json)

## December 6 reliability and editing release

- Existing production read-only aggregate showed six turns over seven days, including two persisted failed turns with three completed provider calls each. The older result records did not contain a failure stage. Sanitized recovery reasons and provider response IDs are now captured.
- The real Azure OpenAI model identified the December 4 synthetic draft by date and status. Its first useful streamed text arrived in 3,098 ms and the turn completed in 6,706 ms with 1,767 input and 669 output tokens. It selected the Closing Prayer proposal in two calls and classified the exact affirmative digest in one call. The initial discussion follow-up hit structured-decision failure. The focused follow-up selected the expected discussion section in two calls, 4,907 ms, 1,920 input and 247 output tokens. Total bounded text calls were ten. The synthetic study observations were supplied by a probe fixture. Durable adoption was verified separately in restricted PostgreSQL.
- TypeScript and contract checks passed. Focused Node suite passed 9/9, including restricted PostgreSQL and interrupted provider recovery. Playwright passed compact-to-expanded/mobile, transport recovery and cancellation, and audiovisual attachment scenarios across focused runs.
- [Compact desktop](evidence/reliability-2026-12-06/compact-desktop.png) · [Expanded desktop](evidence/reliability-2026-12-06/expanded-desktop.png) · [Attachment menu](evidence/reliability-2026-12-06/attachment-menu.png) · [Mobile](evidence/reliability-2026-12-06/cowriter-v2-mobile.png) · [Revision card](evidence/reliability-2026-12-06/actionable-revision.png).

The second production aggregate distinguished the two failures from the separate lookup-limit response. Both were the persisted generic failure after three completed calls. On the prior source, that combination identifies exhausted decision parsing or schema validation. The stored records lack raw provider output, so the exact malformed field cannot be reconstructed.

Post-deployment production shell, API live/readiness, authentication denial, serving image and worker checks passed. Authenticated production editing and streaming remain open because no signed-in contributor session was available. The tablet menu also passed its viewport bounds assertion. [Tablet capture](evidence/reliability-2026-12-06/cowriter-v2-tablet.png)

## Structural editing incident

The historical production read-only query found one matching turn. It was persisted as a successful advisory response with no effect, after three calls on Azure gpt-5.6-luna. Its usage recorded invalid_decision from an earlier attempt. The serving catalog had a single-section replacement and no structural revision tool. The section capability was conditionally supplied based on editing permission and did not require a manually selected study. That release did not record the exact offered names or decisions, so the historical invocation and the actor’s permissions at the exact instant cannot be reconstructed from those rows. The recorded advisory statement was no authoritative capability outcome.

The new registry stores authorized offered names, expansion decisions, selected known names and outcome codes. It excludes read and discovery options from the final proposal-only round. Native proposal services preserve assignment, stale revision checks, source binding and independent approval.

### Structural validation

- Eleven focused Node/restricted PostgreSQL checks passed. They cover actual structural persistence, one coherent apply, exact history restoration as a new revision, unrelated block equality, scope denial, concurrent stale-proposal rejection, and a cross-domain group lookup feeding a plan.
- Three Playwright browser journeys passed. The structural card uses a synthetic browser fixture; the native apply path was exercised separately in restricted PostgreSQL. [Structural revision card](evidence/structural-revision.png)
- Azure gpt-5.6-luna proposed the multi-component change, selected the exact confirmation, committed the synthetic private revision through the same application route, and proposed restoration. The first focused cross-domain run discovered People and Groups and executed group lookup; the last call selected an additional Scripture lookup and exceeded the budget. A second run guessed a tool name before discovery and still exhausted the budget. Latest code advertises the authorized hidden names, can expand a known domain on a guessed tool without dispatch, and removing reads from the final call passed local coverage. Successful final-build live cross-domain synthesis remains open.
- One cross-domain failure used 6,111 input and 75 output tokens in 3,946 ms. The next used 5,717 input and 88 output tokens in 3,738 ms. Neither applied any operation. No live publication, SMS, email or external delivery was requested.
- Registry extensibility was tested by registering a test-only domain, checking input and output validation, checking its permission, discovering it from an unrelated conversation, and using the returned fact in the conversation. The synthetic capability has no production registration.

Native block, approved video and image queue regression checks passed 9/9. The image integration used fake transport and verified native queue idempotence and candidate attachment through a saved revision.

## Adaptive execution incident

The recorded failed group-to-plan attempt consumed three primary calls, 6,111 input tokens and 75 output tokens in 3,946 ms. The first call discovered the group domain. The second invoked group.lookup and returned authorized group facts. The third requested scripture.resolve. Its read did not execute because that round permitted proposals only. No plan or write was produced. The previous stage design made discovery and reads compete with proposal generation even when the group facts were already available. A second run spent its first call on a guessed tool name and reached the same boundary. The objective called for a private plan artifact, so queuing full draft generation would have introduced unnecessary generation and confirmation.

## Adaptive authoring acceptance evidence

| Objective | Strategy | Model calls / capability dispatches | Observation |
|---|---|---:|---|
| General theology | Lightweight advice | 1 / 0 on a fresh local thread | A separate Azure run returned natural advice, preceded by the isolated pending-proposal classifier because that conversation still had an outstanding proposal. |
| Group-based three-day plan | Coordinated | 3 / 4 on final Azure candidate | Collected group and Scripture in one decision. The first proposal had discussion arrays; validation rejected it and Azure repaired it. The plan staged in 6,512 ms using 7,165 input and 658 output tokens. A prior run in the same bounded pass staged the same objective in 2 / 2, 3,528 ms, 4,830 input and 325 output tokens. |
| Multi-source plan | Coordinated | 2 / 2 on Azure | Both synthetic source citations were retained. The plan used uncertainty and quiet reflection from the two attachments. |
| Blank Wednesday draft | Bounded | 1 / 1 on Azure | Model chose the church-local date, then explicit UI/API confirmation persisted a private blank revision. Repeating confirmation returned the same receipt. |
| Unbound video placement | Bounded | 1 / 1 on final Azure candidate | Staged in 1,608 ms with 3,051 input and 82 output tokens. The source was unbound before confirmation. Binding and revision saved together. The 12–35 second excerpt retained pending video review. Analysis result was a synthetic authorized fixture. |
| Structural regression | Coordinated and bounded confirmation | 2 / 2 plus 1 / 1 approval | Azure prepared the overview, move and prayer. Exact confirmation persisted the revision and preserved the unrelated discussion block, followed by native revision restoration coverage. |
| Boundary recovery | Bounded read cache and authorized retry | 3 plus 1 model decision in fixture | An identical read executed once on the first turn. The retry refreshed its retained descriptor before model execution; no operation was repeated or committed. |

The initial Azure pass used eleven requests. The final candidate used four more, exhausting the grant of fifteen. The final group and video probes ran through the actual orchestration and restricted PostgreSQL services. No new video-analysis request was necessary. The live plan and video probes used settled responses, so a first streamed-text timestamp is unavailable. Three Playwright journeys, eleven focused Node/PostgreSQL checks, and TypeScript/contract validation passed. Automated validation used synthetic private drafts and did not send or publish anything.

## Authenticated owner authoring regression

Read-only production inspection matched the reported refinement wording to one actor-scoped thread, without exporting conversation text or identity. The first three turns completed and the third staged plan.v1, with no manual plan pin. At ordinals 4–6, each attempt ended with invalid_decision after three gpt-5.6-luna calls and zero capability invocations. The raw malformed output was never stored. This establishes decision parsing or validation failure before dispatch and rules out a sparse revision execution or required manual plan selection for those turns. At ordinal 8 the draft capability failed batch_source_required. At ordinal 9 three verified Scripture reads succeeded before the same prerequisite rejected generation. None of those turns created a workflow.

The traced backend records had no blank citation labels. The reported browser rendering defect could not be reconstructed from those records. Current rendering omits empty evidence entries and adds the authorized date, passage, study link and available excerpt.

The final live run prepared a sparse day-two patch in one Azure gpt-5.6-luna call, 2,797 input and 145 output tokens. Three native worker requests then generated complete private studies in 7,626 ms, 8,234 ms and 7,374 ms. Their respective input/output token counts were 2,096/1,523, 2,162/1,547 and 2,113/1,404. The request sequence used 19 of 20 authorized text calls over all runs. The successful run kept one conversation and used fixture setup for the opening plan; an earlier live run exercised brainstorming, historical lookup, group planning, sparse refinement and Scripture proposal and exposed a modular persistence bug. The final worker run repaired that bug and verified matching KJV provenance after the native save. No first streamed-text metric was captured for these settled requests.

Accepted synthetic plan `6939e90f-a1d3-4989-ba6e-97eac5279e04` produced saved private revisions `1bc1e6f1-0471-4401-93c8-31e8e050707e`, `ed13a768-447e-4ada-b934-948d2fba51d2`, and `c93a33dd-8671-4db3-b023-122f621927fd`. Each test read back the title, complete content, reference, passage digest and exact plan linkage. The database was synthetic and temporary.

Focused validation passed 11 Node and restricted PostgreSQL checks, three browser journeys, TypeScript and contract validation. The browser used fixtures and the integrated PostgreSQL scenario included a subsequent targeted edit to a generated study. The group distribution regression used separate synthetic author and approver identities and obtained a native group-specific publication receipt locally. The test sent no external notifications. Production publication was not invoked.

### Scanned-document validation and production smoke

The Azure Image Analysis adapter sent a synthetic page under operator authorization and extracted `Synthetic Study Notes` using model `2023-10-01` with a complete read result. The second authorized OCR request used the production API managed identity after its narrowly scoped Image Analysis grant was installed. Azure authenticated that request and returned an empty OCR result. The container's synthetic page renderer lacked fonts, so the application identity run exercised admission and the `OCR_EMPTY` response. Signed-in multi-page extraction, page citations and evidence reuse in a saved draft remain open.

Final production API revision `rooted-api--cowriter-ocr-1ca0867` returned HTTP 200 for liveness and readiness, and the database reported current schema and tenant isolation. Public Co-Writer and Study Studio routes returned HTTP 200. Anonymous session and tenant status routes returned HTTP 401. The single worker replica was healthy. The 15-minute database maxima were 55.66% memory, 16.61% CPU and 12 active connections. The exact images and traffic are recorded in [the release record](RELEASE_AND_ROLLBACK.md).

## Configurable monthly allowance regression

The restricted PostgreSQL Co-Writer integration passed with recorded usage of 210,000 and a configured limit of 300,000. A subsequent request was rejected at admission under a lowered 250,000-token limit because its reservation would have exceeded that limit. The rejected request did not invoke the model. Backend TypeScript validation passed. Validation used the fixture model.

## Application-owner production acceptance

The owner reported 9 of 9 scenarios passed on the authenticated production core. The scenarios covered brainstorming, historical study research, young adults planning, targeted plan refinement, Scripture-first private draft generation, contextual study editing, structural editing, theological context switching, and return to prior study work. All nine had no notes. No numerical quality ratings were supplied. This acceptance applies to the evaluated journey. Streaming interruption and performance, security probes, multimedia processing, publication and independent pastoral review remain separately tracked.

### Durable continuation and multi-page evidence

- The restricted PostgreSQL run forced the first three model decisions to consume the interactive boundary, then executed the actual durable task. Two worker claims raced and produced one continuation. Azure gpt-5.6-luna staged a dated two-day plan for the authorized synthetic ministry group in one real request. The continuation took 2,375 ms and consumed 3,026 input and 190 output tokens. The initial three calls were fixtures. The worker refreshed the group observation, used the same turn ID and left a proposal only. A separately registered test-only media handler exercised the same worker contract. A task tied to a different actor's session was rejected and its payload was unavailable to a different contributor.
- Two Azure Read requests recognized both synthetic scanned-page images in 4,620 ms through the local application. Both used model 2023-10-01. This passed live recognition and page-specific evidence retrieval but initially exposed a reference parser bug. A replay of the two recognized page contents after correction saved actual native private revision `a513d593-c091-4380-8c33-9ae4d6ebf054`. The native generator received both page labels and both recognized excerpts. Draft generation used the deterministic model fixture. The real OCR requests were not repeated.
- Three browser journeys passed, covering two image-only pages from one PDF, compact and expanded layout at desktop, tablet and mobile, short sampled MP4 plus aligned audio, incremental reply text, interruption, poll fallback and explicit cancellation. This was a fixture-backed browser session, separate from the live Azure tests.
- Provider usage for this directive was one primary text request and two OCR requests. This run sent zero new audio, direct-video or YouTube provider requests. Automated testing did not publish to congregation members or send any external notifications.

| Owner scenario | Result |
|---|---|
| Brainstorming | Passed |
| Historical research | Passed |
| Group-based planning | Passed |
| Plan refinement | Passed |
| Scripture-first private draft generation | Passed |
| Contextual editing | Passed |
| Structural editing | Passed |
| Context switching | Passed |
| Return to previous work | Passed |

### Long media processing status

The current direct-video path accepts browser-decodable MP4 or WebM up to 25 MB and three minutes for sampled visuals. It uses up to six timestamped samples and makes no continuous visual analysis claim. Browser video audio extraction is limited to supported files of up to 8 MB and 90 seconds. Standalone transcription accepts the validated mono 16 kHz PCM WAV format up to 90 seconds. Successful transcripts can retain phrase timestamps. The durable handler can support future media tasks, but long original ingress, scoped staging and retention, checkpointed extraction, aligned timeline processing and resume are still incomplete. The production worker currently has its study image storage setup. Durable long audio would also need an explicitly scoped storage path and Speech access for its worker identity. No new storage or provider infrastructure was provisioned.

The final restricted PostgreSQL scenario verified a plan remains available after 20 intervening messages and that a bounded, versioned objective checkpoint persisted. Both final backend health endpoints returned 200 and the single worker was healthy. Fixture streaming passed locally. Production authenticated streaming benchmarks and replica-transition behavior remain open.
