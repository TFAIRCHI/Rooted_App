# Rooted Together AI Study Co-Writer infrastructure assessment

**Assessment date:** December 4, 2026  
**Repository baseline:** `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908`  
**Scope:** Contributor workspace, Study Studio, supporting API, workers, persistence, provider integrations and deployment evidence.

The assessment covers the visible working tree, which contains substantial pre-existing tracked and untracked changes, including the latest edit, group and video paths. Line numbers refer to that snapshot. The commit identifies its base. Release documentation describes separate production-derived commits and image revisions. **Verified code** means inspected implementation. **Live inventory** means a read-only Azure control-plane observation. **Recorded** means prior repository test or release evidence. **Inferred** means predicted from code. **Unknown** means the evidence is insufficient. Source references use repository-relative paths and line numbers so the excerpts and paths can be cross-checked later.

## 1. Executive summary

The Co-Writer is a hybrid of text chat, a persisted study workflow, and scoped proposal and command endpoints. The workspace launcher accepts free text and the application can answer open-ended questions. It also produces structured curriculum, saves private study drafts, proposes saved-study edits, and incorporates approved video ranges. The active panel often decides which experience the contributor gets before inference. It uses wording patterns, the selected study and section, and the state of a planning run. Different paths then consult different histories and return different result types.

Five findings matter most to a modernization decision.

1. **Two conversation substrates share one panel.** Guided planning stores a workflow thread and uses durable PostgreSQL jobs. Saved-study and video exchanges use a study-scoped conversation endpoint and generally block on the provider. The active UI holds their conversation identifiers in a per-mount map. There is no canonical cross-study conversation.
2. **The manager is a bounded planner.** It can propose a typed task graph, run selected application operations, and record artefacts. Domain services and explicit routes enforce authority. The inspected model requests send an empty provider tool list. Specialist labels do not establish independently running agents.
3. **Study authoring and governance are reusable.** Revision checks, verified KJV text, tenant and actor policies, draft staging, approval and publication gates already exist. These are the best execution boundary for a conversational layer.
4. **Multimodal support is real and uneven.** Browser-extracted Word/PDF text and authorized YouTube analysis feed authoring through separate paths. The image generation and sermon audio paths have their own contracts. There is no unified evidence manifest or mixed-file conversation intake.
5. **The usual failure path ends at the UI.** Some missing inputs already become plain-language dialogue. Conflicts, provider failures and ambiguity more often become a banner, command state or task code. They rarely reach a model as safe, structured outcomes it can help resolve.

Pilot a primary conversational layer over existing application services and workers. Keep the current Studio and workflow routes available during migration. Within the pilot, separate conversation, proposals, confirmed writes and durable progress at the contract level, while rendering them in one thread.

## 2. Current system maturity assessment

| Area | Assessment | Evidence |
|---|---|---|
| Authoring and governance | Functional private draft generation, scoped edits and revision-bound handoff. | `backend/src/modules/study-workflows.ts:370,434`, `backend/src/api/cowriter-routes.ts:327`, `backend/src/modules/study-publish.ts:10` |
| Conversational product | Useful within bounded modes. Cross-study follow-ups, generalized recovery and intent negotiation are incomplete. | `frontend/components/guided-study-cowriter.tsx:169,255,316`, `backend/src/modules/study-workflows.ts:288` |
| Sources and media | Document text and timestamped video are implemented. General multimodal intake is foundational. | `frontend/components/guided-study-cowriter.tsx:262`, `backend/src/workers/video-source-worker.ts:148` |
| Orchestration and operations | Durable workflow and multimedia execution exist. Interactive model calls, background statuses and error correlation use different mechanisms. | `backend/src/modules/study-workflows.ts:583`, `backend/src/api/cowriter-routes.ts:178`, `backend/src/workers/worker.ts:14` |

**Validation:** 21 focused local unit/adapter tests passed during this assessment. They cover plan scope, graph validation, fallback behavior, YouTube URL and metadata parsing, transcript and range validation, and Gemini response handling. No full suite, end-to-end scenario, production message, provider inference, or tenant database query was performed during this assessment. Prior integration/browser and recorded live-provider evidence is identified separately in §§19 and 25.

## 3. Repository and environment inventory

| Layer | Technology and responsibility | Active dependency and limit | Code evidence |
|---|---|---|---|
| Browser and workspace | Next.js 16.4.6, React/React DOM 19.3.1, TypeScript 7.0.2, CSS, browser File API. Mammoth and PDF.js extract text. | App Router workspace → React portal → same-origin API. Local component state and browser storage mediate several kinds of conversation. | `frontend/package.json`, `frontend/components/workspace.tsx:71`, `frontend/components/guided-study-cowriter.tsx:25,262,401` |
| API and routing | Node 24, Fastify 5.12.7, Zod 4.6.7, native fetch. | Next rewrites browser requests to the API. Fastify registers workflow, Co-Writer, provider and multimedia routes. Shared authorization, validation and errors. | `backend/package.json`, `frontend/next.config.ts`, `frontend/lib/api.ts`, `backend/src/app.ts:34` |
| Identity | OIDC/JWT via jose 6.2.12, server-side session and CSRF. Local test issuer via oidc-provider 9.12.2. | Browser session → identity/capabilities → Postgres tenant context. Platform identity and church membership are separate. | `backend/src/auth/routes.ts`, `backend/src/auth/session.ts`, `backend/src/infrastructure/database.ts:50` |
| Persistence | PostgreSQL via pg 8.23.1; CI Postgres 17. | Transactions, composite tenant relationships, forced RLS, JSONB histories, versions, source hashes, ledgers and jobs. App startup asserts the expected schema. | `backend/src/infrastructure/database.ts`, `backend/src/app.ts:45`, migrations 019, 021, 049–052 |
| AI text inference | Azure OpenAI Responses through `CowriterAdapter`, `WorkflowModel`, `CowriterManagerPlanner`, and edit adapters. | Deployment selected through environment. Active direct and guided paths use native HTTP, Zod and application scheduling. Adjacent generic provider adapter can also target OpenAI. | `backend/src/integrations/cowriter.ts:15,39`, `backend/src/integrations/study-workflow.ts:108`, `backend/src/integrations/ai.ts:104` |
| Worker | Node worker process and PostgreSQL queues for workflow steps, provider jobs, images, video and publication. | Main loop sequences service families. Video has its own polling loop in the same process. Capacity contention and long-request behavior depend on live replicas and configuration. | `backend/src/workers/worker.ts:1`, `backend/src/modules/study-workflows.ts:583`, `backend/src/workers/publication.ts` |
| Object storage | Azure Blob SDK ^12.34.0 and Azure Identity ^4.14.1. Image and narration assets have separate storage integrations. | Private image assets use controlled delivery. Conversation documents are extracted text in Postgres. YouTube stays remote. | `backend/package.json`, `backend/src/api/study-image-routes.ts:78`, `backend/src/integrations/study-audio-storage.ts` |
| Retrieval | Scoped SQL, source excerpt selection, local KJV corpus, manager history lookup. | Relevant to source-grounded drafts and limited approved-study research. No vector index, embeddings pipeline, Azure AI Search or cross-turn RAG on the inspected path. | `backend/src/modules/cowriter-manager-tools.ts:18`, `backend/src/integrations/study-workflow.ts:60`, `backend/scripture/` |
| Video | YouTube Data API, YouTube IFrame Player API, Google Gemini and Azure transcript analysis. | Flags, per-church and source limits, publication policy and confirmed source bindings control availability. | `backend/src/modules/video-sources.ts:33,121`, `backend/src/integrations/gemini-youtube-analysis.ts:35`, `frontend/components/study-video-player.tsx:30` |
| Hosting and delivery | Multi-stage Node 24.11.1 Docker images, Next standalone container, API container, same backend image for worker and migration job. | Public frontend → internal API in recorded topology. No separate APIM/gateway layer identified in the path. GitHub checks precede manual Azure rollout. | `Dockerfile`, `.github/workflows/check.yml`, `deploy/azure/ci-cd-process.md:105` |
| Observability | Fastify structured logs, request IDs, readiness/liveness, database audit events, provider response IDs/usage where adapters keep them, worker logs and ledgers. | Control-plane alerts and workspace exist. No end-to-end conversation trace, latency distribution, alert delivery or cost dashboard verified. | `backend/src/app.ts:34–46`, `backend/src/modules/study-workflows.ts:577`, `backend/src/workers/worker.ts:16` |

Configuration keys are included by name only. `EXTERNAL_SERVICES_ENABLED` gates real provider integrations. `STUDY_COWRITER_MANAGER_ENABLED` adds manager planning on eligible requests. `STUDY_VIDEO_ENABLED`, `STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED`, `STUDY_VIDEO_TRANSCRIPT_ENABLED` and the video publication policy gate different operations. Images have a separate `STUDY_IMAGE_ENABLED` pilot. Local fixture and release verification fetch substitution exist at `backend/src/integrations/workflow-runtime.ts:6–12`. A configured indicator confirms adapter setup logic, while the study-scoped status explicitly returns `verified:false`. See `backend/src/api/cowriter-routes.ts:89` and `backend/src/api/study-workflow-routes.ts:24`.


### Azure verification as of December 4, 2026

Read-only Azure CLI control-plane queries were scoped to inventory fields, model deployment metadata and allowlisted configuration indicators. No credentials, tenant identifiers, domains, resource IDs or secret values are included here. “Ready revision” is the control plane's latest ready revision field. Traffic weights describe the app's reported ingress configuration and do not establish repository provenance.

| Evidence level | Resources and observations |
|---|---|
| Live inventory, Central US | Main frontend, API and worker Container Apps reported Running. Frontend has external ingress and latest ready revision suffix `reader-sticky-mobile-1203`. API has internal ingress and latest ready suffix `listen-menu-1202`. Each reports a 100% ingress weight. Worker latest ready suffix `memory-kjv-1202`, with no ingress. API and worker have system-assigned identities. |
| Live inventory, application dependencies | Central US Flexible Server PostgreSQL 17 reported Ready with public network access disabled. Central US storage account, VNet, Container Apps environment, migration job and managed certificate exist. Private DNS zone/links and registry are present. Existing East US frontend/app environment and VNets in East US and East US 2 are also present. Inventory alone does not prove these historical resources are on the current request path. |
| Live inventory, inference | Azure AI accounts/projects in East US and East US 2, and successful model deployments for GPT-5.6 Luna (2026-07-09) and GPT Image 2 (2026-04-21). API and worker names for the default text deployment match Luna, with no routine override present. Worker configuration references GPT Image 2. |
| Live inventory, feature configuration | API/worker both had Co-Writer, external services, manager, images, video, direct YouTube and video publish enabled. Both matched the application platform video-policy version. Authorized-transcript analysis flag and workflow fixture/verification overrides were absent in the inspected templates. Speech was enabled in API template. |
| Live inventory, supporting services | Entra external identity directory resource, Log Analytics workspace, action groups and scheduled query rules, Azure Communication Services and email resources are present. Effective route dependencies, alert telemetry and delivery were outside verification. |
| Recorded, current data-plane status unknown | Private image container and roles in image rollout record. Gemini federation and URL-only analysis in multimedia release/validation records. Release and deployment documentation describes readiness, image rollout, provider smoke and historical acceptance; those runs are separate from the present assessment. |
| Referenced only or no active evidence | Historical failed PostgreSQL deployments and alternate topology proposals. No evidence of an active separate APIM, Service Bus, Redis, vector database or Azure AI Search dependency in the inspected Co-Writer architecture. Availability of these services elsewhere would not establish usage. |

Inventory sources: Azure CLI `resource list`, `containerapp list/show`, `postgres flexible-server list`, `cognitiveservices account deployment list`. Repository comparison: `deploy/azure/README.md:12–49`, `deploy/azure/ci-cd-process.md:105–137`, `deploy/azure/study-image-rollout-20261111.md:3–32`, `docs/multimedia-co-writer/RELEASE.md:20–88`. The release documents include branch-specific migration identities and later features not represented by the checked-out commit alone. Compare schema contents and image lineage before attributing any working-tree behavior to production.


## 4. Current architecture diagram

Solid arrows depict inspected application paths. Azure hosting relationships reflect the deployment topology described in the release material. The source version of a running image requires artifact provenance.

```mermaid
flowchart LR
  C[Contributor browser] --> N[Next.js workspace and Study Studio]
  C --> ID[OIDC identity]
  N -->|Same origin API rewrite| F[Fastify API]
  F -->|Session and scoped transaction| P[(PostgreSQL)]
  F -->|Blocking chat or proposal| O[Azure OpenAI Responses]
  F -->|Enqueue scoped commands| P
  W[Node worker] <-->|Claim leases and persist outcomes| P
  W -->|Manager, plan, day, transcript| O
  W -->|Private study image and narration assets| B[(Azure Blob)]
  W -->|Metadata| Y[YouTube Data API]
  W -->|Authorized URL analysis| G[Google Gemini]
  N -->|Official range player| I[YouTube IFrame]
  F -->|Authorized media reads| B
  W -->|Approved publication and delivery| P
  F --> L[Structured container logs]
  W --> L
```

## 5. Message lifecycle

| Stage | Active implementation |
|---|---|
| 1–3. Composition, state, selection | `GuidedStudyCowriter` stores initial `task`, workflow `reply`, selected run, selected study, block context, video selections and source state. Studio events and URL slot can set the target. Before a scoped operation the panel asks the editor to save through `rooted:prepare-study`. |
| 4. Request construction | `sendMessage` routes to `sendInitialMessage`, a workflow command, or `sendStudyRequest`. The API helper sends the same-origin cookie, CSRF and optional idempotency key. Guided workflow commands include version on updates. Study messages include conversation and current head revision. |
| 5–6. Authentication and validation | Fastify authenticates session, checks CSRF on writes, resolves active membership in a tenant transaction, and parses strict Zod input. Workflow requires the capability bundle. Study requests require `ai:use` and editor authority. Edits require an unpublished editable head. |
| 7–9. Intent, context and prompt | UI regex/scope selects a branch. Backend workflow tests source, references, state, task keywords and explicit dates. Request builders attach bounded history, church profile, study or series, source excerpt, calendar context and KJV text where applicable. |
| 10–12. Model and tool execution | Direct chat invokes Azure synchronously. Guided chat, planning and day creation use persisted jobs. Optional manager jobs generate typed tasks. Worker validates scope and calls approved services. Backend-controlled proposal/adoption handles selected study changes. |
| 13–15. State, response and validation | Plain chat parses provider text and usage. Structured paths parse JSON, validate allowed IDs, fields, passage or date, and store artefacts. Model or template text communicates proposal status. The system creates, moves, edits, reviews or publishes only through the route/service performing that action. |
| 16–18. Persistence, rendering and failures | Guided turns persist with the run and return in polling snapshots. Direct completed pairs persist with the scoped conversation; the active React panel separately stores visible study turns. Errors become route responses, recorded request/run states, or selected clarification turns. Busy and retry controls depend on the branch. |

Evidence: `frontend/components/guided-study-cowriter.tsx:125–215,249–261,295–382`, `frontend/lib/api.ts`, `backend/src/api/study-workflow-routes.ts:21–75`, `backend/src/api/cowriter-routes.ts:178–318`, `backend/src/modules/study-workflows.ts:271–352,583–790`.

### General conversational request

```mermaid
sequenceDiagram
  participant U as Contributor
  participant P as Guided panel
  participant A as Workflow API
  participant D as PostgreSQL
  participant W as Worker
  participant M as Azure
  U->>P: Ask for ideas about prayer
  P->>A: POST study-workflows/chat
  A->>D: Create private run and queued plan job
  A-->>P: Workflow snapshot
  W->>D: Claim job
  W->>M: Plain chat for clarification mode
  M-->>W: Answer and usage
  W->>D: Append assistant text and direction_review
  P->>A: Poll workflow
  A-->>P: Render saved reply
```

### Weekly study planning

```mermaid
sequenceDiagram
  participant U as Contributor
  participant P as Guided panel
  participant A as Workflow API
  participant W as Worker
  participant M as Azure
  participant D as PostgreSQL
  U->>P: Provide sermon evidence and desired days
  P->>A: Create reviewed-source workflow or discuss then prepare
  A->>D: Bind source, profile, scope and queued jobs
  opt Manager enabled and eligible
    W->>M: Propose scoped plan
    W->>D: Execute applicable reads and record task ledger
  end
  W->>M: Generate typed dated plan
  W->>D: Validate and store plan and reply
  P->>A: Poll and display plan
  U->>P: Review and confirm
  P->>A: Versioned intent or confirm command
  W->>M: Generate complete day payloads
  W->>D: Validate and stage or commit private draft revisions
  P->>A: Poll draft mappings and status
```

### Existing study editing

```mermaid
sequenceDiagram
  participant U as Contributor
  participant P as Guided panel and Studio
  participant A as Study Co-Writer API
  participant M as Azure
  participant D as PostgreSQL
  U->>P: Request edit against selected draft
  P->>P: Flush Studio edits and resolve study or block
  P->>A: Read head and create or reuse study conversation
  P->>A: POST messages with savedStudyEdit and base revision
  A->>D: Authorize and reserve against current scoped head
  A->>M: Generate structured edit
  M-->>A: Proposed section changes
  A->>D: Persist result after rechecks
  A-->>P: Show review controls
  U->>P: Confirm changes
  P->>A: POST requests/id/adopt with If-Match
  A->>D: Recheck and save a new revision
  A-->>P: Return updated head and refresh Studio
```

### Unsupported or failed operation

```mermaid
sequenceDiagram
  participant U as Contributor
  participant P as Panel
  participant A as API or worker
  participant M as Model
  U->>P: Request unsupported or conflicting action
  alt Wording or target fails a frontend rule
    P-->>U: Show chooser or error
  else Routed to general conversation
    P->>A: Enqueue dialogue
    A->>M: Ask for advisory reply with no tools
    A-->>P: Persist and return reply via polling
  else Operation fails validation or execution
    P->>A: Submit command
    A-->>P: Return safe error or persist failed task
    P-->>U: Banner, status or explicit retry
  end
```

### Attachment or YouTube source

```mermaid
sequenceDiagram
  participant U as Contributor
  participant P as Panel
  participant A as API
  participant W as Worker
  participant Y as YouTube and Gemini
  participant M as Azure drafting
  alt PDF or Word
    U->>P: Attach one document
    P->>P: Extract browser text and show status
    P->>A: Send text and source confirmation with workflow
  else YouTube link
    U->>P: Paste URL or use Sources
    P->>A: Classify role and register URL
    W->>Y: Fetch metadata and validate eligibility
    P->>A: Confirm authorized analysis
    W->>Y: Analyze approved URL or process supplied transcript via Azure
    W-->>A: Persist bounded candidate evidence
  end
  A->>W: Queue source-grounded planning or generation
  W->>M: Send extracted text or bounded analysis evidence
  W-->>A: Save validated plan or draft with pending media selection
  A-->>P: Poll plan, preview or recovery state
```

## 6. Frontend architecture and UX assessment

**Active hierarchy.** `Workspace` owns membership, church switch, data refresh and route content; it mounts one `GuidedStudyCowriter` per user/church. The launcher opens a portal-rendered panel. Inside are the header, `CowriterMenu`, selected-study controls, `VideoSourcePanel`, planning messages, selected-study turns, progress, proposal and confirmation sections, and a shared-looking textarea. Study Studio integrates through `UnifiedPlanEditor`, `ContentEditor`, `ModularStudyBuilder`, `DraftStudyPreview` and custom events. The older `StudyCowriter` component defines explicit chat/weekly/draft modes and preview/apply controls. A JSX callsite search found the guided component mounted in the working-tree workspace and no active `<StudyCowriter>` callsite. Its API is still reached by the new panel's study edits and video requests. See `frontend/components/workspace.tsx:71`, `guided-study-cowriter.tsx:77,130,402–489`, `study-cowriter.tsx:43,115–244`, `content-editor.tsx:429,553,625,661`, `unified-plan-editor.tsx:47,84` under `frontend/components/`.

| UX dimension | Current behavior and implication |
|---|---|
| Entry and controls | Users can start planning with free text. The selected-study chooser and workflow controls are visible and affect routing. The panel requires four capabilities even for initial read-only discussion. This is current product coupling; normal read-only dialogue could have a narrower permission boundary. |
| Composer | Same textarea switches between `task` and `reply`. Enter submits, Shift+Enter inserts a newline and IME composition is excluded. Both routes cap messages at 2,000 characters. Separate paperclip and video controls, drag/drop for a document, and menu-based source and study controls. |
| Bubbles and suggestions | User/assistant plain text in paragraphs, no general Markdown renderer in this panel. Plan, confirmations and task UI surround rather than belong to the message list. Several actions are conditional on current workflow state rather than on a specific turn. |
| Loading and recovery | Busy flags and single-flight refs disable composer actions. Workflow is polled, with status text and explicit retry for failure. Selection or provider errors show outside the thread. No message edit, branch or generic regenerate control. A successful turn clears input; typed failure input is generally retained. |
| Layout | Fixed ~360 px panel, centered expanded ~900 px panel, mobile viewport constraints and a one-column direction layout at 600 px. The base stylesheet reserves desktop space at 1440 px, while the Studio stylesheet overrides workspace margin for the workflow popup. Expansion changes CSS in the same instance. This is an overlay, with no dedicated conversation route or coordinated split-pane layout. |
| Accessibility and scrolling | Labelled controls, dialog role, Escape, focus restoration, status/alert regions and a labelled planning log are present. It follows latest messages conditionally and preserves manual reading position. No modal focus trap is evident for the modeless overlay. Verify focus order between portal and Studio, busy announcements, mobile keyboard visibility and screen-reader ordering of the two histories in a browser audit. |
| Persistence | Close hides the same mounted panel and stops run polling. Scope-keyed session storage retains open state, two draft strings, selected study and video selections. Local storage remembers the workflow ID. Navigating/remounting can recover the workflow; study turns/proposals and the per-study conversation map live in React. The earlier-study viewer retrieves a saved thread for display but explicitly continues new work in the current thread. Staged document text and some transient confirmation UI are in memory. |

Evidence: `frontend/components/guided-study-cowriter.tsx:25–127,139–165,169–215,262–294,402–489`, `frontend/components/cowriter-menu.tsx:4–14`, `frontend/app/study-creator.css:72–164`, `frontend/app/studio-stages.css:84`.

**Existing visual reference.** The public product showcase capture illustrates the header, task progress card, distinct chat bubbles and document control at narrow width. It is a repository-published demo visual, with no production tenant session opened for this assessment. The layout and controls described above reflect the inspected working tree independently of the capture.

![Public product showcase capture of the compact Co-Writer panel](../../frontend/public/product-showcase/cowriter-notes-compact.webp)

| Future experience | Feasibility and dependency |
|---|---|
| Welcome and conversation starters | UI work can reduce the visual emphasis on forms immediately. Context-aware starters depend on a backend-provided capability and current workspace snapshot. |
| Persistent thread, history and new conversation | Requires one thread ID with ordered turns and links to existing workflow and scoped proposal records. Resume should restore pending actions and task progress. |
| Unified composer and plus menu | Reuse textarea, document parsing where suitable and source controls inside a single source tray. Mixed previews and lifecycle need a shared source record. |
| Streaming and progress | Requires streaming delivery for prose and durable events for job milestones. The current spinner and polling cards can serve as fallback UI. |
| Plans, study previews, Bible references and schedule suggestions | Reuse direction cards, draft/member preview, Scripture and calendar displays. Render only validated data, bound to a turn and artifact ID. |
| Revisions, diffs and confirmation | Existing proposal cards supply a start. Add a typed before/after diff against the exact revision and show consequences at the point of confirmation. |
| Expanded workspace and split view | Extend the current expanded affordance into a stable route. Keep Studio editing and its autosave boundary, then project the selected revision beside the thread. |

Authorization, revision identity, source rights and approval are integrity requirements. A four-capability launcher gate, keyword-gated entry and modal-like forms are current interaction choices. Date disambiguation is necessary when multiple candidates remain. Asking a natural follow-up with server-verified candidates can satisfy that requirement.

## 7. Prompt architecture and conversational behavior

| Prompt and evidence | Representative text and behavior |
|---|---|
| Shared chat persona, `backend/src/integrations/cowriter.ts:5–6,39` | “You are the Study Co-writer, a teaching assistant preparing proposals for human review.” It asks only when missing facts are essential, fills reasonable gaps with labelled assumptions, uses intermediate depth, separates sermon evidence and suggestions, and returns plain text under 700 words. It explicitly limits authority claims and canonical quotations from memory. The default profile identifies a demo sermon-notes collaborator with no assumed denomination. |
| Workflow clarification, `backend/src/integrations/study-workflow.ts:79–81,110–114` | Reuses the persona with a context instruction to “ask at most two focused questions” and “never require a form before answering the user.” It can answer or brainstorm without a structured plan. The workflow context frames open turns in terms of eventual study creation. |
| Plan and complete day, same file at 72–105,115–148 | “For a plan include a conversational reply that directly answers the latest question” and “Honor the latest USER corrections.” The same request carries a strict plan or day schema, exact reference allowlist, source ID, date offsets and complete fields. Optional prompts cover source-supported stories, quiz, matching activity and selection of eligible video candidate IDs. |
| Manager, `backend/src/modules/cowriter-manager-plan.ts:113–141` | “Interpret the latest user request and select only necessary actions. Return a proposed plan, not an action result.” It names existing study, source and date scope, requires explicit publish intent and ends “Return only the schema.” Its output is machine-facing. |
| Field draft and revision, `backend/src/integrations/ai.ts:39–40,104–129` | “You propose plain text study fields for human review.” Azure adds exact field coverage, evidence per field, bounded titles and canonical-looking references without verse text. Schemas validate evidence IDs and required fields. |
| Saved-study section edit, `backend/src/modules/cowriter-study-edits.ts:26,52–99` | Uses saved sections, selected block, reviewed notes, church profile, verified Scripture and recent turns. The model supplies advisory prose and a small set of typed edits. The mapper applies only recognized operations, keeps the selected block boundary when passed, and preserves the rest of the payload within that contract. |
| Video edit, `backend/src/modules/cowriter-video-edits.ts:31–32,52–72` | “Interpret the latest contributor request as at most one video action and propose it for explicit review.” It asks a focused question for ambiguity or another requested edit, restricts block/candidate IDs, and permits zero matches. |
| Source analysis, `backend/src/integrations/video-transcript-analysis.ts:97`, `backend/src/integrations/gemini-youtube-analysis.ts:94,108` | Specialized evidence extraction and candidate selection. Transcript uses provided cues. Gemini requires evidence of spoken audio, bounded ranges, themes and candidate summaries. These are analysis instructions and schemas, outside the conversational persona. |
| Church guidance, `backend/src/api/provider-routes.ts:163–174`, `backend/src/modules/study-workflows.ts:117,293` | Compiles principles, interpretation boundaries, voice and standing instructions from reviewed settings into a profile plus version/hash. Fallback profile applies when rights/configuration are absent. Manager and edit inputs may carry bounded subsets, and validation is specific to each path. |

There is a consistent review-oriented identity across the reusable chat prompt and guided generation. Warmth is encouraged implicitly by collaboration and focused questions, with stronger emphasis on caution and scope. Plain chat can discuss a goal with no action, but it lacks capability awareness. During plan refinement the same turn must satisfy study structure and often a single-day restriction. When writing is complete, the branch adds a conversation-only instruction preserving the plan. Structured outputs are appropriate for draft data; the coupling occurs when an exploratory reply must also return valid plan data. The UI and backend add fixed summaries, success text and limitations, including “My understanding,” “Plan ready,” and review instructions. See `backend/src/modules/study-workflows.ts:329,744,783` and `backend/src/api/cowriter-routes.ts:288`.

The major tension is between dialogue and workflow instructions, particularly when a prompt asks for a free conversational answer in a mode expected to produce a complete revised plan. There is no discovered competing set of autonomous agent personas. Theological guidance appears as bounded context, while source matching and KJV verification are deterministic. The manager's theology function records aligned checks and human-review boundaries; it does not establish correctness of every interpretation. Appendix §26 includes request excerpts.

## 8. Intent recognition and routing

| Stage | Mechanism | Consequence |
|---|---|---|
| Frontend routing | `sendMessage` scans edit/creation/video verbs, section phrases, a short list of “continue edit” phrases, explicit dates and selected context. Video day resolution is separate from regular edit targeting. `sendInitialMessage` infers batch via count/series regex and selects a route based on source and study state. | “Revise this section” can enter the scoped path. “Make Wednesday’s questions harder” can miss the edit rule. With several study matches, date resolution falls back to the selected target or asks for a choice in specific branches. Typographical and indirect requests have no robust deterministic match. |
| Workflow gating | `requestsStudyCreation`, explicit image/move/review/publish/activity/research regexes, source reference extraction, state checks and scoped IDs. Normalized explicit dates can anchor a plan. | Rewording can change mode, especially before a source is approved or after a study is saved. Read-only clarification exists for incomplete grounding. Other failures require retrying after resupplying an exact target, rights or passage. |
| Semantic planning | Model interprets prose within clarification, plan, day or edit scope. Manager proposes only an enumerated intent and allowlisted tasks. Deterministic fallbacks replace selected invalid or incomplete proposals within preapproved scope. | Context can clarify references such as “the second one” within a single visible plan. There is no universal intent classifier or capability negotiation ahead of routing. |
| Tool execution | API and worker choose service functions after validating structured plans. Provider requests carry `tools:[]`. | A one-turn multi-operation request works only where predefined workflow combinations exist. A plain question can be advisory; it does not automatically trigger authoritative lookup. |
| Fallbacks | UI chooser, natural clarification, missing-input response, schema/authority errors and handoff cards. | Goal changes may remain scoped to the next day or save workflow. There is no generic unsupported-operation classifier or global recovery turn. |

Evidence: `frontend/components/guided-study-cowriter.tsx:255,295–382`, `frontend/lib/cowriter-intent.ts:2–12`, `backend/src/modules/study-workflows.ts:271–352,639–644`, `backend/src/modules/cowriter-manager-plan.ts:77–109,131–183`.

A single conversational router could gather missing facts across turns and select capability candidates semantically. The server would resolve references to authorized IDs, validate schemas, produce typed ambiguities or conflicts, and execute only at the permissioned confirmation boundary. A contributor should be able to explore a goal while draft proposals stay pending, or change one pending proposal without invalidating unrelated threads.

## 9. Agent architecture and orchestration

There is a dependency graph with states, specialist roles, artefacts and a deterministic executor. The manager adds a model-generated plan with scope and cycle checks. The evidence supports a Magentic-inspired bounded planner and ledger. The backend manifests and inspected imports show native TypeScript, fetch and Zod, with no Magentic/AutoGen/Agent Framework runtime in the Co-Writer path. The design records under `research/Agentic Research/2026-11-09-study-cowriter-orchestration/` describe broader roles. Call sites determine which responsibilities actually run. See `backend/src/modules/cowriter-orchestration.ts:4–109`, `cowriter-manager-plan.ts:8–45,77–142`, `cowriter-manager-tools.ts:269–294`, and `study-workflows.ts:583–753` under `backend/src/modules/`.

| Role | Runtime implementation, contract and relevance |
|---|---|
| Coordinator / manager | `CowriterManagerPlanner.plan` receives request, bounded history, profile, tenant-scoped IDs and dates. Azure returns a strict plan and usage; worker validates dependencies, effect and explicit intent. Runs as a durable guided job when eligible, or synchronously on scoped `kind:draft`. It cannot give itself permission. |
| Research | `executeManagerRead` reads a scoped source, study, calendar, approved/public material or readiness by task. Approved-study search derives terms from a reviewed source. It returns an artifact identifier and structured read data. No autonomous web or general semantic corpus search. |
| Theology | `executeManagerScriptureCheck`, `executeManagerTheologyReview`, and workflow review rows. Deterministic KJV and reference validation plus profile/matching evidence and human review. No independent theology model invocation found. |
| Curriculum planner | `WorkflowModel.generate` plan job, strict model output transformed into dated plans and validated. It can use prior messages, references, profile and current plan. |
| Study writer | Day jobs, `CowriterAdapter.propose`, `proposeSavedStudyEdit`. Bounded text calls and validated payloads lead to staged complete days or explicit adoption. |
| Visual | Manager queues image task when explicit and dependencies allow, using a worker image integration. Returns a candidate asset; contributor supplies alt text and confirms attach. Queue and provider failures enter the ledger. |
| Activities and games | Day output can include validated quiz/matching. Manager can apply supported, passage-based structured activities on a mapped study through revision service. Other games and an autonomous agent are unsubstantiated. |
| Calendar | `read_calendar`, date scope checks and selected move command use SQL and `moveStudy`. No Calendar model or dynamic external scheduling agent. |
| Publishing | Graph readiness and human handoff. Manager tools for review and publish are explicit commands with version and authorization. The publication worker serves application scheduling/delivery. |
| Memory verse | Local reference resolution and typed study data, with authoring prompts able to request a memory verse. A graph node records verification. No separate model agent. |
| Additional specialization | Gemini/authorized transcript analysis and scoped video edit use independent provider contracts. They do not negotiate together or share a general conversation memory. |

Scheduling is hybrid. Manager chooses candidates within a fixed vocabulary and code implements execution order, read dependencies, effect gates and savepoints. The manager and plan may run on consecutive claims. Several reads execute sequentially, and their artifact IDs are ledgered; the plan request is prepared in advance, so the main generation call does not generally receive the manager's fresh read results. Some capabilities run concurrently with the main worker via the separate video poller. Dependency cancellation, version checks, explicit retry and per-task savepoints are implemented. A deterministic reply synthesizes selected success cases; there is no broad deliberation or evidence-based conversational recovery loop. Preserve the planner where a durable multi-step plan is helpful. Calendar checks, approved corpus queries, revision writes and publication should remain explicit deterministic tools.

## 10. Application capabilities and tool inventory

The manager enum and dispatcher form a bounded application action list. They are not a discovery registry for ordinary turns. `executeManagerTool` and explicit versioned routes use different subsets, and a task's presence in the plan does not prove it will execute. For any write below, normal session/CSRF, tenant and domain authority apply. A successful proposal is advisory until the execution endpoint returns a saved result. `W` denotes workflow, `M` manager, `S` study-scoped Co-Writer, and `A` separate application/Studio.

| Operation | Exposure, inputs and result | Authority, effects and failure |
|---|---|---|
| Search existing approved studies | M, `search_approved_studies` uses a reviewed source ID and matching terms. A workspace already returns scoped study data. | Tenant and reviewed-source scope; read-only. Empty matches and restricted records. No automatic natural-language historical query from an ordinary conversation. `cowriter-manager-tools.ts:18–62`. |
| Read study content | S binds selected study/date/head and excerpt; saved edit includes richer content. M can read scoped IDs. | Editor/workspace authority varies by path. Read-only, stale/missing head errors. `cowriter-routes.ts:31,190,238`, `cowriter-manager-tools.ts:18`. |
| Plan week / create individual drafts | W, task, date intent, reviewed text/library or analyzed primary video, profile, assignee, series or create option. Returns plan and per-day revision mapping. | Version/hash and date validation, rights and confirmation. Private slots/plans/content are committed after successful generation. Busy, incomplete, occupied and missing-grounding guards. `study-workflow-routes.ts:52–95`, `study-workflows.ts:200,354,370,434`. |
| Edit or rewrite saved study | S typed scoped change; W managed new revision or selected-study writing. Required head, request, conversation and optional block. | Editor; draft state; proposal adoption via If-Match/base revision. Draft/ref/source/profile changes produce conflict. Returns new version. `cowriter-routes.ts:178,327`, `cowriter-study-edits.ts:26`, `study-workflows.ts:463`. |
| Modular components | S selected block text proposal or direct UI duplicate/reorder, A manual modular builder. | Existing editor checks and save semantics. No universal model command for arbitrary block structure. Stale/unavailable block requires refresh. `guided-study-cowriter.tsx:335,377,438–439`, `modular-study-builder.tsx:50`, `save-revision.ts:10`. |
| Questions, reflection, application | W complete day fields; S field proposals and scoped edits where recognized; A text/block editing. | Grounded schema and contributor review. Changes are limited to requested supported scopes when targeted. Invalid complete fields fail generation. `study-workflow.ts:30,83,100`, `ai.ts:5–8,77`. |
| Memory verses | W prompt/structured content; A verified rendering by reference. | Resolves from KJV corpus and participates in revision review. Missing/invalid references can be omitted or rejected by applicable validation. `study-memory-verses.ts:4–17`, `study-workflow.ts:100`. |
| Activities and games | W quiz/matching JSON; M limited passage-based activity on a mapped target; A modular authoring. | Explicit intent and dependency check for manager, schema and passage verification. Writes a draft revision, failures ledgered. Free-form game administration absent. `study-workflows.ts:454,706–721`. |
| Multimedia | S video proposal/edit, W planned clips, M generated image, A source/media authoring. | Rights, policy, analysis state and candidate validation. Confirmation for meaningful attachment or video approval; pending clips cannot auto-publish. `cowriter-routes.ts:351`, `cowriter-video-evidence.ts:172`, `study-image-routes.ts:26,66`. |
| Access groups and assign studies | A People/Groups and Study Studio distribution/adaptation routes. No general group tool in the manager vocabulary. | Tenant/group and membership boundaries. Active app supports group-aware delivery and reading; conversational “use this for men’s group” lacks end-to-end tool exposure. `people-routes.ts:18`, `study-adaptation-routes.ts:14`, `frontend/components/study-distribution.tsx`, migrations 045, 047. |
| Calendar and rescheduling | W plans with date/time/timezone; M read and scoped move; S preview/apply route exists; A calendar/editor. | Revision/slot ETag, scoped dates, lifecycle authority, availability constraints. Manager can execute an explicit scoped move when dependencies succeed; selected action flow can present preview. Move creates revision and can renew approval. Returns slot/study state or conflict. `cowriter-actions.ts:10–59`, `cowriter-manager-tools.ts:63`, `study-lifecycle.ts:73`. |
| Submit review / publish | A application lifecycle, M explicit review/publish commands attached to manager tasks, W handoff and readiness. | Approver selection, revision, approval ID, ETag and explicit publish confirmation. Server grants publication authority, checks visibility and returns a confirmed result. Cannot infer permission from text. `study-workflow-routes.ts:137–154`, `cowriter-manager-tools.ts:229,249`, `study-publish.ts:10`. |
| Sermon sources and guidance | W selects reviewed library source, reviewed text or primary video; S attaches text; A providers/sermon UI captures and reviews. Guidance flows in as a versioned profile. | Rights and church ownership. Text is a copied revision-bound source, with source hash and allowed references. No broad AI source browse by default, and no conversational guidance-setting write. `provider-routes.ts:163–197`, `study-workflows.ts:117,215`, `cowriter-routes.ts:163`. |
| History and previous versions | A revision history and current aggregate API; M limited corpus reads; thread-specific history retrieval. | General Co-Writer has no automatic multi-study/previous-version resolver or natural-language restore tool. Prior content can inform a proposed new revision if defensively loaded and reviewed. `core-routes.ts`, `revisions.ts`, `cowriter-manager-plan.ts:8–13`. |

Exact running endpoints use the prefixes in §26. Capability reuse can wrap service methods in an allowlisted catalog with typed parameters and outcomes, actor/scope checks, effect classification, confirmation policy and idempotency. Keep existing deterministic business logic behind those contracts.

## 11. Conversation memory and contextual knowledge

| Context | Persistence and retrieval | Limits |
|---|---|---|
| Immediate guided thread | `study_workflows.messages` JSONB stores contributor/assistant turns. The run references selected content, source/profile snapshots, current plan, confirmation, mapping, manager ledger and jobs. The latest eight turns feed planning, with special truncation when conversation turns become source evidence. | No summarizer, embedded durable recall or thread-global tool results. Tool artefacts are primarily ledger entries and UI state. Working mode can constrain interpretation of a follow-up to the next day. |
| Immediate study thread | `cowriter_conversations` is bound to actor/church/study and selected calendar date. Its messages survive successful calls. `cowriter_sources` records reviewed text and digest. `cowriter_requests` stores status, exact base revision, result, source/profile bindings and ledger. | Last eight messages, 1,000 chars each, trimmed to approximate 10–12 KB total context with up to 4,000 chars source and 1,800 chars body before further trimming. Saved-study edit separately maps current sections. Attaching a new direct source resets message history. Moving the study invalidates the old date scope. |
| Active workspace | Session establishes actor and church. SQL resolves current revision and rights. Workflow records assignee, selected series/study, church or selected slot timezone, reference Sunday, date map and availability checks. | No universal active group or working set. UI context can remain sticky and date/revision checks protect subsequent writes. A prior assistant proposal in one route is not supplied to another. |
| Long-term church knowledge | `provider_budgets` holds current reviewed profile, guidance version and accounting. `church_ai_guidance_revisions` preserves revisions. Church sources, sermons, series and prior approved studies are persisted separately. | No contributor preference memory, semantic history, ministry objectives retrieval or cross-run summarization. Passage and KJV handling exist. Per-contributor translation preference is not a demonstrated inference input. |
| Resume and retention | Guided runs default to 30 days, with worker cleanup/erase. Study conversations default to seven days and expired content is lazily scrubbed at new conversation creation for that actor. Manual erase clears private content subject to execution state. Already-saved drafts may remain. | Expiry blocks normal retrieval; actual cleanup timing is separate. API rechecks rights and selected date; site local/session storage has its own lifetime. Provider `store:false` is a request option rather than proof of provider-wide retention or deletion. |

Evidence: `backend/migrations/019_study_cowriter.sql:1–36`, `021_guided_study_workflows.sql:1–52,77–129`, `032_cowriter_guidance_series.sql:6`, `backend/src/api/cowriter-routes.ts:38,121–175,203–245,301`, `backend/src/modules/study-workflows.ts:117,274,330,584`, `frontend/components/guided-study-cowriter.tsx:56–75,99,179,437`.

“The second one” has a meaningful referent if the current plan and recent dialogue still contain the second item. “Same approach for Friday” carries no reliable cross-study object identity across routes. Durable context should store typed references such as conversation turn, plan item, study/revision, group and pending proposal IDs. Resolve references at the point of use and enforce the current scope again for every read and write.

## 12. Attachment and multimodal architecture

In the matrix, **store** refers to the representation available to Rooted and **reuse** refers to a demonstrated linked scope. The source is material incorporated into a draft only through the applicable allowlisted authoring workflow.

| Source | Attach and store | Process and understand | Reuse, cite and incorporate |
|---|---|---|---|
| PDF | One document at a time via Co-Writer picker/drop, up to 10 MiB. Browser extracts pages and sends text with filename and rights/review flags. PostgreSQL stores the extracted text, not PDF bytes. | PDF.js embedded text only. No OCR, trusted page map, worker parsing or provisioned index. Failure as attachment status; scans without text require another representation. | One active text source per scope, reusable in that workflow. Source/field evidence can identify the text snapshot. Formal page-level citations are absent. |
| Word | Same picker/drop and cap for `.docx`; legacy `.doc` unsupported. | Mammoth raw text. Layout, embedded images and precise document coordinates are discarded. | Same text-based provenance and limitations as PDF. |
| Plain text / Markdown / sermon transcript | Paste into message or setup; direct source schema accepts `.txt` and reviewed text. General picker accepts PDF/DOCX. Reviewed provider source supports text capture. No native Markdown file picker or Markdown metadata. | Normalization, passage regex, excerpt selection; provider-side sources can carry reviewed spans. No speaker diarization from pasted text. | Text grounding and source snapshot IDs; no full conversation search or stable rendered span citations in the main thread. |
| Images (PNG/JPEG/WebP) | No composer image upload/input route. Separate Studio image generation/edit task and Blob-backed private rendition. | Provider generates/edits images with explicit prompt or existing asset; Sharp participates in validation/processing. No image semantic context in the general conversation model request. | Image asset can be reviewed and attached with alt text in a study. The thread does not retrieve visual evidence across turns. |
| Slide decks and scanned pages | No presentation pipeline, media extraction or OCR found. | Unsupported. | Attach an independently prepared text/PDF extraction through an existing route where rights permit. |
| Sermon audio | Separate provider transcription endpoint, `sermonId`, authorized content and language. Encrypted job payload in PostgreSQL. Co-Writer has no audio turn input. | Provider adapter uses audio transcription. Size and duration checks (adapter max 25 MB and two hours), inspection and budget gates. Actual configured production availability unverified. | Result creates a transcript needing review. Reviewed library source can then ground workflow and produce a source snapshot. The source recording is not direct chat memory. |
| Direct video file | No direct video upload/understanding pipeline in Co-Writer. Some formats including MP4/WebM exist in the separate audio transcription adapter. | Audio extraction/transcription behavior depends on that separate provider. No visual/timestamped file-to-study path verified. | No direct video citations or embedded uploaded range in a study. |
| YouTube link | Paste or Sources form. Canonical video ID, role, metadata and typed job/analysis rows. Video bytes remain on YouTube/provider. | Authorized direct audiovisual Gemini analysis or authorized user-provided timestamped transcript via Azure if enabled. | Scope reuse and bounded candidate IDs; artifact records candidate range, rationale and evidence reference. Official checked-range embed can appear in an approved study. |
| Public website | Separate provider URL source accepts authorized TXT/VTT/SRT on approved hosts. The composer has no general web tool. | The provider ingestion adapter checks HTTPS, allowlisted host, DNS addresses and bounded fetch behavior. The conversational path does not fetch generic pasted pages. | Captured text spans need separate source review. URL presence alone establishes no citation or content understanding. |
| Existing Rooted studies | Selected study, head and optional block passed by IDs, or restricted manager lookup. No attach-as-source UI spanning arbitrary prior studies. | One current study or scoped lookup; no embeddings or generalized passage/topic retrieval. | Exact revision links and proposed edits. Multi-study grounded citation is incomplete. |
| Existing church sermon resources | Reviewed library source selected in planning. Source spans copied and hash-bound. | Text grounding and reference extraction. No generic search of all prior sermons through chat. | Compatible with workflow and revision-source snapshots. |
| Multiple mixed sources | Feature-specific handling permits limited combinations of one text/library source and several selected videos (up to five IDs accepted by workflow). | Video jobs and document extraction work independently. No unified image + PDF + video bundle, order, deduplication or permissions manifest. | Workflow references and binds analyzed videos by evidence hash, while the document slot is single. No uniform cross-turn citations. |

Evidence: `frontend/components/guided-study-cowriter.tsx:60–65,249–284,487–489`, `backend/src/api/study-workflow-routes.ts:52–71`, `backend/src/api/cowriter-routes.ts:163–175`, `backend/src/api/provider-routes.ts:178–197,345–365`, `backend/src/integrations/transcription.ts:24–35`, `backend/src/api/study-image-routes.ts:26–87`, `backend/src/modules/cowriter-video-evidence.ts:11,38,172`.

Client-side document parsing narrows the backend surface to text and saves original-file storage. It also moves resource use and parser risk into the browser. Extension and byte gates are present, while page-count, expansion/CPU limits, quarantine, malware-scanning and OCR are unverified for this path. Reviewed-source rights are an attestation and review workflow. The prompt treats documents, profiles and external content as untrusted, and server-side authority checks limit effects from injected text. For a generalized source system, use tenant-scoped IDs with visibility, ownership, consent, provenance, dedupe and retention. Treat any later original-file storage and parser processing as separate permissioned capabilities with quotas, isolation and safe delivery. Actual extraction latency, storage usage and provider cost were not measured.

## 13. YouTube and video integration

1. **Detect and register.** `extractYoutubeUrls` and `normalizeYoutubeUrl` validate known YouTube URL forms and an 11-character ID. `collectVideoSources` determines primary vs supplemental with wording heuristics, can ask for the role, and registers or reuses scoped sources. Initial workflow registration and selected-study clips use different frontend routes. The selected-study path has explicit handling for the immediately preceding role question. Evidence: `backend/src/integrations/youtube-source.ts:8–33`, `backend/src/modules/cowriter-video-evidence.ts:25–65`, `backend/src/api/cowriter-routes.ts:216–237`.
2. **Verify playback.** A worker looks up the canonical ID using YouTube Data API `videos` metadata, checks duration, visibility and embeddability, and records status. Direct analysis requires a verified public embeddable recording, enabled provider and authorized use with explicit source rights. Missing or restricted videos become unavailable or playback errors. Evidence: `backend/src/integrations/youtube-source.ts:36–75`, `backend/src/modules/video-sources.ts:141,235–247`, `backend/src/workers/video-source-worker.ts:103–110`.
3. **Analyze evidence.** Direct mode sends the normalized YouTube URL as video file data to the configured Google Gemini endpoint. Rooted does not download the video or fetch a public caption transcript. The direct adapter requires audiovisual output usage evidence including audio, then validates structured candidate ranges, context and references. The optional authorized transcript path accepts timestamped cues, validates ordering and in-duration boundaries, chunks cue sets and validates returned ranges against supplied text. This mode uses Azure text inference. Untimestamped notes can still ground ordinary study planning. No automatic caption download or fallback fetch exists. Evidence: `backend/src/integrations/gemini-youtube-analysis.ts:94–155`, `backend/src/integrations/video-transcript-analysis.ts:29–127`.
4. **Select and place.** Primary sources can ground progression; supplemental sources reinforce it. Model chooses from eligible candidate IDs with placement and teaching rationale. Backend enforces exact source evidence, candidate validity and uniqueness, then creates pending video blocks. A selected study can propose insert, move, remove, trim, replace, find, review, reflect or role changes within the video contract. `StudyVideoPlayer` uses official player APIs and bounded start/end behavior. Draft-range approval and study publication are separate, with eligibility and policy checked again. Evidence: `backend/src/modules/cowriter-video-evidence.ts:71–187`, `cowriter-video-edits.ts:52,133,176`, `study-video-segments.ts`, `frontend/components/study-video-player.tsx:30,83,90`.
5. **Recover and retain.** Invalid URLs are rejected. Pending analysis, no usable candidates and missing grounding can yield assistant-like fixed text or Sources status. Failed jobs expose specific safe messages, retry/cancel when permitted, and clear temporary transcript ciphertext after success or expiry. Analysis reuse is limited by church, actor, ID, expiry and cache signature, with retained video block links in study revisions. Contributor UI can work with multiple sources but there is no general conversation-level media memory. Evidence: `backend/src/modules/video-sources.ts:191–215,250–307`, `backend/src/workers/video-source-worker.ts:35–50,114–145`, `backend/src/modules/study-workflows.ts:134–177`.

The application follows an official metadata/player route and implements a platform or versioned church decision for commercial/privacy use. Those controls establish application authorization, while source-specific rights, provider account terms, commercial scope, retention and consent still require governance evidence. Google documents eligible YouTube inputs. Official caption download requires permission to edit the caption track. The API policies restrict copying audiovisual content without authorization. The appropriate recovery for unavailable audio/captions is authorized notes or a transcript supplied by the contributor, or another eligible source. [Google video-understanding documentation](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/video-understanding) · [YouTube caption permissions](https://developers.google.com/youtube/data/reference/rest/v3/captions/download) · [YouTube Developer Policies](https://developers.google.com/youtube/terms/developer-policies/)

## 14. Error handling and conversational recovery

Fastify maps Zod and application exceptions to `code, message, requestId, details?`. Internal errors use a generic message. Shared transport maps timeouts/transport uncertainty, HTTP 429/5xx, invalid JSON and bounded bodies to integration errors. On several paths the error is then flattened into a string or failed status. Important failure distinctions therefore survive in logs or a ledger but not in the next model turn. See `backend/src/app.ts:34–43`, `backend/src/integrations/http.ts:24–42`, `frontend/lib/api.ts`, `backend/src/api/cowriter-routes.ts:294–317`, `backend/src/modules/study-workflows.ts:583–634,786–790`.

| Failure and origin | Backend and model visibility | Contributor outcome and recovery |
|---|---|---|
| Missing/ambiguous target, unsupported request | UI regex may stop before API, or generic conversation gets a request and no callable operations. The video edit schema can return `clarify`. | Study chooser, exact-date notice, advisory answer, or handoff. Conversation can continue, but there is no global pending clarification record with verified alternatives. |
| Validation, missing grounding, policy and limit failures | Zod or domain guard rejects before provider. Workflow can instead append a fixed missing-passage or video-role message. | Banner or dialogue; add reviewed source, clarify passage/date, or adjust input. Provider generally receives no structured failure context. |
| CSRF, role or tenant scope | Auth denies before action; database RLS and services filter inaccessible objects. Final checks can discard output after membership change. | Permission or unavailable error. Continuing requires permitted context; avoid describing inaccessible objects. |
| Concurrent edit/date conflict | Current revision, plan hash, ETag/source hash, or slot authority mismatch. Manager move uses a savepoint and records a bounded failure code. | Banner or “needs attention”; reload/replan or choose a new date. No generic conflict-to-alternatives model turn. |
| Model refused, incomplete, wrong JSON or invalid fields | Adapter validates status, response shape, evidence and usage; may retain a safe reference. Selected manager fallbacks repair some invalid scoped plans. Remaining errors settle failed or submission unknown. | Generic or adapter message, retained input, explicit retry. No draft claim until persisted result. User usually has to restate or use retry control. |
| Timeout, transport, rate limit, interrupted worker | Timeout via AbortSignal. Direct and workflow jobs avoid automatic paid resubmission on uncertain completion. Video may retry bounded 429s with backoff under safe conditions. Worker lease expiry marks ambiguous submission and reconciles budgets. | Request/worker status or banner. A scoped direct repeated key can inspect original status, while workflow retry is explicit. No generic same-turn reasoning on whether a retry is safe. |
| Document/YouTube analysis failure | Browser parser handles failed extract/unsupported file. Video worker stores safe source status and code. Study paths can produce fixed text for unavailable candidates. | Attachment chip, Sources action, replace source, retry or cancel where allowed. Prior UI planning thread may survive. No fallback intake composed across all attachment modes. |
| Approval or publication restriction | Execution requires approved current revision, matching hash and authority, and video gates. Manager plan can record readiness and propose review. | Studio handoff, readiness card or API error. A user may submit for review where allowed. General chat has no universal per-study result for “publish all.” |
| Partial execution | Atomic multi-day commit defers visible batch drafts until all required generation passes. Sequential mode keeps earlier confirmed saves. Optional manager task failures use savepoints and a ledger. | Workflow reports failed, paused conflict, or partial status. Existing revisions can remain. The saved mapping distinguishes them, though prose and UI do not always explain each outcome. |
| Unhandled or unexpected fault | Unexpected API exceptions reach the global handler. Inference catches can flatten unknown failures. Some worker exceptions reach a name-only log and the next loop; expiry handles surviving leases. | Generic error, spinner until next observed state, or retry control. Direct success history and request settlement are separate transactions, so a crash between them is a consistency risk to measure. |

A shared outcome should include `category`, `safeMessage`, `recoverable`, `missingInputs`, `alternatives`, `retryPolicy`, `changes` and operation/correlation ID. A calendar conflict can supply authorized alternative dates, a source failure can supply eligible input types, and publication can return current approval requirements per draft. Keep debug data in restricted telemetry. Generate user prose from the safe outcome and display the proposed continuation as an artifact. Only the committed outcome and its effect IDs can support a claim of success. On connection loss distinguish `unknown` from `failed_no_change` until authoritative reconciliation.

## 15. Interactive conversational artifacts

The application already renders typed content inside the panel vicinity. It binds most rendering to current run state rather than a stable assistant turn.

| Structured feature today | Reuse and gap |
|---|---|
| Plan DTO, day list, readiness and confirmed draft mappings | Reuse validated plan/day previews and deep links. Anchor each version to its originating turn and preserve earlier versions for follow-up. |
| Status/manager graph, reference checks, review handoff | Reuse progress and approval cards with domain facts. Use “ready for approval” only when the correct revision is checked. |
| Saved-study and video proposal | Buttons accept or dismiss a proposal. Study edit displays changed text; no unified before/after revision diff in the thread. Reuse the revision compare route and `DraftStudyPreview`. |
| Image candidates and video range previews | Reuse source/clip/alt-text modules and video player. Show source attribution and one clearly scoped decision. |
| Confirmations | Reuse permission checks and state transitions. A typed confirmation artifact needs exact target, effect, expiry, version and action-specific idempotency key. |

The target message envelope can contain prose, typed artifacts, suggestions and actionable confirmations as independent fields. Use stable IDs, server-known renderers, and safe text as a fallback. Never encode executable controls in model-generated Markdown. Reusable Studio components include `ContentEditor`, `DraftStudyPreview`, `MemberPhonePreview`, `ModularStudyBuilder`, `VideoSourcePanel`, `VideoSegmentEditor`, Study Studio schedule UI and `CowriterManagerStatus`. Evidence: `frontend/components/guided-study-cowriter.tsx:446–477`, `frontend/components/content-editor.tsx:553,661`, `backend/src/api/core-routes.ts:181–185`.

## 16. Streaming and background operations

| Mechanism | Observed implementation | Implication |
|---|---|---|
| Study-scoped chat/edits | Ordinary JSON HTTP request waits for provider then validation/persistence. Single-flight UI. No SSE, WebSocket or incremental text in this path. | User sees a busy state through the full call. API request/response and proxy behavior limit perceived responsiveness. Scoped request ID/status exists, with limited recovery in the guided UI. |
| Guided workflow | Versioned POST responds with a snapshot. While open, browser polls roughly every 1.5 seconds. PostgreSQL jobs persist, claim with `SKIP LOCKED`, and use two-minute leases. | No token streaming. Restore across refresh through run ID; claim/commit/version handling limits duplicates; idle open polling adds load. Cancellation prevents further workflow progress and late results from being committed when invalidated. |
| Video and images | Independent durable jobs, polling and stage/status. Video runs on a five-second worker loop; video leases are 12 minutes. Main loop sequences workflow and image work with a one-second pause. | Real stage milestones exist. Cancel/lease recovery varies by job; provider submission can still complete externally after cancel. Other navigation remains possible, but active guided conversation blocks overlapping turns in working states. |
| Publication | Durable schedules and publication worker, guarded by approval and revision. | Keep as an application job/command and display verified result. |

No time-to-first-token, typical latency, concurrency throughput or disconnect rates were measured. Documented provider demonstrations are individual runs and do not establish a percentile baseline. An event stream over a thread can carry streamed advisory text and validated progress events with monotonically ordered IDs. Durable multi-day generation, source analysis and images can continue through disconnect; clients can reconnect or poll the same run. Progress should describe observed transitions such as queued, source checked, draft saved and awaiting approval. Do not stream private reasoning or imply completion before persistence. Evidence: `frontend/components/guided-study-cowriter.tsx:99–112,382–387,482–487`, `frontend/lib/video-sources.ts:63–140`, `backend/src/modules/study-workflows.ts:388–433,583–613`, `backend/src/workers/video-source-worker.ts:30–80`, `backend/src/workers/worker.ts:14–23`.

## 17. Security and contributor oversight

- **Execution authority.** OIDC-backed session authentication and CSRF protect mutations. `Database.transaction` applies tenant and actor session-local claims, reloads active membership and adds permission context. RLS enforces church/actor privacy for Co-Writer histories. Role/capability checks, editor assignment and aggregate access are enforced by application services and rechecked on relevant worker claims and writes. Group access is a separate distribution and reader domain. Evidence: `backend/src/auth/session.ts`, `backend/src/infrastructure/database.ts:44–61`, `backend/src/api/cowriter-routes.ts:31–46`, migrations 019, 021, 045, 047.
- **Scope and integrity.** Apply uses a base revision and ETag. Workflow commits bind confirmation, plan, profile and source digests and verify current scope and schedules. Manager plans validate allowed IDs/dates, dependency order and explicit intent. `saveRevision` resets approval on a new head, and calendar move may create a new draft revision. Evidence: `backend/src/api/cowriter-routes.ts:327–383`, `backend/src/modules/study-workflows.ts:434–469`, `save-revision.ts:10,55–62`, `study-lifecycle.ts:73`.
- **Publication and destructive operations.** Publication is externally visible and requires a current human approval for the exact revision, authority checks and applicable video policy. Publication IDs, schedule handling and locks protect duplicate publication. Withdrawal and deletion are application lifecycle actions with authority and consequences. There is no general destructive Co-Writer tool. Evidence: `backend/src/modules/study-publish.ts:10–40`, `backend/src/api/core-routes.ts:160–174,201–310`, `backend/src/workers/publication.ts`.
- **Audit and concurrency.** Workflow commands use an advisory transaction lock plus prior command key/input hash. Study message requests have actor-scoped key/hash; editor operations have ETags and transaction locks. Important actions write audits and immutable revisions. An operation key is not guaranteed to survive every UI remount. The direct inference result/history writes deserve trace-based reconciliation testing. Evidence: `backend/src/api/study-workflow-routes.ts:37–49`, `backend/src/api/cowriter-routes.ts:178–190,294–317`, `backend/src/modules/cowriter-manager-tools.ts:63–122`.
- **Effect classes.** Reading allowed content is read-only; brainstorming and proposals are advisory; confirmed generation saves private drafts; move and attach are state-changing; review submission changes authority workflow; publication is externally visible and approval-bound; destructive lifecycle actions stay in their existing explicitly authorized pathways. Manager move/activity paths can execute when scope and explicit text cues pass, without always going through the same visible confirmation interaction as proposal adoption. Normalize confirmation by effect, including an exact preview for consequential rescheduling, while keeping permission enforcement server-side.
- **Evidence and private content.** Provider instructions treat content as untrusted and disable provider tools. This limits effect escalation but does not prevent incorrect semantic grounding or a sensitive model echo. Avoid placing unrestricted workspace data into prompts. Sensitive settings and secrets are outside this report. Runtime policy/grant completeness, data residency, provider retention and audit coverage require independent verification.

## 18. AI models, performance, and cost

| Path | Provider/model and parameters | Input, output and recovery |
|---|---|---|
| Co-Writer chat and workflow clarification | Azure Responses, effective deployment chosen by `AZURE_OPENAI_ROUTINE_DEPLOYMENT` then `AZURE_OPENAI_DEPLOYMENT`. Live resource model GPT-5.6 Luna, version 2026-07-09. | Text to plain text; 1,500 output tokens, 45 s; `reasoning.effort:none`, `store:false`, no tools or streaming requested. App caps serialized input at 25 KB in adapter with additional scope-specific budgets. |
| Workflow plan and day | Same default runtime. Conditional isolated fixture and verification overrides. | Strict JSON, default 3,000 output tokens, configured bound up to 4,000, 45 s. Limits estimated from serialized bytes, with usage verified. |
| Manager planner | Same Co-Writer runtime in active paths. Generic implementation has OpenAI-compatible branch. | Strict task graph, 12 KB serialized bound, output 1,200, configured timeout 45 s via Co-Writer or 30 s default. Some invalid proposals get deterministic fallback; no fallback model selection found. |
| Field proposals | `OpenAIResponsesAdapter` selects Azure or generic OpenAI from caller. Co-Writer uses Azure. | Strict JSON evidence fields, scoped draft reserves 12,000 input / 1,500 output, timeout 45 s via Co-Writer or 30 s default. No provider tools. |
| Saved-study and video proposals | Azure Co-Writer runtime. | Structured text and edit data; saved-study 2,800 output / 60 s; video 900 / 45 s. Both keep the exact current study scope. |
| Authorized video transcript | Azure Co-Writer deployment. Feature and encryption gate. | Timestamped text chunks, 2,000 output per call, 35 s, strict JSON; validate candidate boundaries against supplied cues. |
| Direct YouTube analysis | Gemini configured adapter, code constant `gemini-3.5-flash`, Azure managed identity to Google federation. | Canonical YouTube audiovisual URL, schema-constrained JSON, temperature 0.2, low thinking, 2,400 outputs, 135 s per analysis call. Positive audio modality usage required. |
| Study images | Azure image adapter, live resource GPT Image 2 version 2026-04-21. | Text plus optional scoped image → one validated PNG, medium quality, default 1536×1024, 90 s. Private Blob retention and candidate review. |
| Adjacent audio | Config-driven OpenAI audio transcription for sermon sources and Azure Speech neural narration for study playback. | Separate workflows. Transcription produces text needing review; narration reads study and produces audio, with caching. Exact production transcription model and use unknown. |

Evidence: `backend/src/integrations/cowriter.ts:15–19,39–61`, `study-workflow.ts:72–125`, `workflow-runtime.ts:6–12`, `ai.ts:104–129`, `video-transcript-analysis.ts:97–127`, `gemini-youtube-analysis.ts:10–11,35–69,119–149`, `study-images.ts:13–20,43–72`, `transcription.ts`, `study-speech.ts` under `backend/src/integrations/`; `backend/src/modules/cowriter-manager-plan.ts:115–142`, `cowriter-study-edits.ts:83–86`, `cowriter-video-edits.ts:70–71`.

These are application parameters, not the providers' advertised maximum context or capability lists. Provider-native function calling and text streaming are unused in the current request contracts. Provider-side caching and pricing were unverified. Date/source snapshots, plan JSON, prompts and latest history are retransmitted as needed. Vector lookup is absent. Video analysis has an explicit application cache and image/narration features have their own persisted artifacts. Workflow reserves tokens in advance, limits attempts to 32 per run, and accounts for uncertain submissions conservatively. Selected-study routing sets a 200,000 cap on monthly allowance and uses daily controls. These values are guardrails and do not measure actual consumption.

Simple dialogue in clarification mode can use one model call. In grounded manager-eligible flows the manager and planner both interpret the new request, followed by one or more day calls. Avoid paying for duplicate reasoning on advisory turns. Pass only the relevant revisions, short excerpts and scoped tools into the conversational context, retain durable evidence IDs, and reuse existing analyzed sources within current authorization. Measure request-to-first-text, queue delay, task duration, input/output tokens, per-operation model count, cache hits and outcomes before selecting models or adjusting capacity. No aggregate latency, cost, quota utilization or workload distribution was derived from this assessment.

## 19. Representative conversational scenario assessment

All 16 scenarios are assessed from source, supplemented by existing test cases and recorded evidence. None was executed end to end for this assessment. Labels describe the exact wording and expected conversational experience, so a feature can exist while a scenario remains partial.

| Scenario and desired result | Current path, expected outcome and cause |
|---|---|
| **A. Prayer series brainstorming.** Discuss a direction and ask a useful follow-up. | **Supported within an advisory turn.** Initial request generally goes to `/study-workflows/chat` → clarification model → polling reply. The teaching persona can brainstorm and ask a focused question. Rate/configuration dependent. Prompt and workflow framing can steer it back to audience and sources. `guided-study-cowriter.tsx:255`, `study-workflow.ts:110–114`. |
| **B. Sermon to Mon/Wed/Fri studies.** Ground a dated plan in sermon evidence. | **Partially supported.** Reviewed doc/library source or notes with recognized passage and creation intent can produce a plan; dates are validated, confirmed and drafted. “Help me create studies” may be recognized, while “Monday, Wednesday and Friday” alone does not necessarily trigger batch inference. Missing grounding yields clarification or guard. Workflow/prompt/UX. `study-workflows.ts:200–232,271–330`; `study-workflows.test.ts:23`. |
| **C. Second study for young adults.** Edit a referenced plan item. | **Partially supported.** Discussion includes latest history and plan. Before confirmation the plan can change; after sequential intent confirmation other days are preserved and only the next day can change. Cross-thread or already saved “second one” has no reliable object identity. Context/workflow. `study-workflows.ts:329–330,768`. |
| **D. Create, schedule and add questions to three drafts.** Decompose request once and track each outcome. | **Partially supported.** Three-draft request can trigger batch, workflow creates dated private slots and complete content including discussion. A dated draft is not a scheduled publication. Group assignments and publication scheduling lack generic conversational access. Confirmation and approval remain separate. Orchestration/authority. `guided-study-cowriter.tsx:249–260`, `study-workflows.ts:434–493`, `core-routes.ts:286–310`. |
| **E. PDF, two images and YouTube.** Attach and reason across three modalities. | **Unsupported as stated.** Single PDF extraction and multiple video source IDs can contribute to a plan. Image inputs are outside the composer. No common source manifest. Frontend and processing architecture. `guided-study-cowriter.tsx:262–284,487–489`, `study-workflow-routes.ts:52–64`. |
| **F. Make Wednesday’s discussion questions harder only.** Resolve exact study and bounded edit. | **Partially supported.** This wording lacks a saved-edit cue and weekday resolution is not general. Selecting the exact draft/section and using a recognized edit request can enter the reviewed edit path. The typed contracts can preserve other fields, but route/scope choice matters. Frontend/intent. `guided-study-cowriter.tsx:295–345`, `cowriter-study-edits.ts:26–50`. |
| **G. Same approach for Friday.** Reuse meaning from earlier work on a new target. | **Unsupported as a reliable cross-study action.** May work as refinement if Friday is part of the current plan; no durable typed relationship transfers “same approach” between scoped threads. Context/routing. `guided-study-cowriter.tsx:179–185,313–382`, `study-workflows.ts:329–330`. |
| **H. Move Wednesday to occupied Friday.** Explain conflict and offer valid alternatives. | **Partially supported.** Move services enforce current slot scope, date conflict and authority. Exact phrase may need a selected study or scoped manager date. Failure is API error/task code, with no authoritative alternative date follow-up. Date scope includes series/group rules, so occupancy alone is not necessarily a universal conflict. Backend plus recovery. `cowriter-actions.ts:16–59`, `study-lifecycle.ts:73`, `study-workflows.ts:681–700`. |
| **I. Unsupported capability.** Describe available choices in friendly language. | **Partially supported.** No provider tools in normal reply. May get advisory text or capability-unavailable/handoff if known by graph; no universal capability discovery or recoverable unsupported result. Orchestration/prompt. `cowriter-orchestration.ts:51–83`, `cowriter.ts:39–49`. |
| **J. YouTube transcript unavailable.** Suggest authorized notes or alternate input. | **Partially supported.** Direct eligible YouTube mode need not fetch a transcript. Missing audio, inaccessible video, or unavailable analysis surfaces through Sources or fixed text. Authorized transcript input is a separate flag; ordinary pasted notes can still ground another plan. Infrastructure/recovery. `video-source-worker.ts:123–145`, `cowriter-video-evidence.ts:83–95`. |
| **K. Close, navigate and return.** Resume same conversation and pending decisions. | **Partially supported.** Same mounted panel keeps state. Saved workflow reopens via user/church key. Scoped-study history can be viewed but current map, live transcript and pending proposals are not restored automatically. Context/frontend. `guided-study-cowriter.tsx:56–75,99–112,179,437`; existing `frontend/e2e/cowriter.spec.ts:5`. |
| **L. Publish study requiring another person’s approval.** Explain exact gating and enable review handoff. | **Partially supported.** Services enforce approval; readiness and explicit review route exist if scope permits. Natural bulk publication or permission recovery is not generally routed. Backend/UX. `study-workflow-routes.ts:137–154`, `study-publish.ts:10–23`. |
| **M. “Can you make it better?”** Identify the object and ask what improvement matters. | **Partially supported.** General chat may ask for clarification. Exact text misses the specialized edit regex, and existing plan state may frame it as planning feedback. No durable ambiguity resolution. Frontend/context. `guided-study-cowriter.tsx:316–382`, `study-workflow.ts:110–114`. |
| **N. Pause planning to explore theology.** Discuss passage without losing approved direction. | **Partially supported.** Plain clarification chat can discuss Scripture, and completed runs have advisory conversation. Active planning may expect a full plan or scope to one day. KJV checks and review exist; no separate universal research route. Prompt/orchestration. `study-workflows.ts:288,329–340,730–754`. |
| **O. Previously covered this passage?** Search authorized historical studies with precise references. | **Unsupported as a reliable generic query.** Manager scoped research may search approved study content from a reviewed source; default chat lacks reliable canonical corpus tools and results don't generally ground the prebuilt plan request. Retrieval/orchestration. `cowriter-manager-tools.ts:35–56`, `study-workflows.ts:330–352,649–658`. |
| **P. Three drafts, two generated.** State which drafts exist and continue safely. | **Partially supported.** Batch keeps staged outputs private until all required days complete; sequential mode preserves earlier saved drafts. Retry/version logic and manager partial states exist. No standard prose distinguishing staged, committed and failed work. State/error architecture. `study-workflows.ts:413–445,487–496,627–634`; existing `study-workflows.test.ts:23`. |

Existing source tests are meaningful evidence of intended behavior. `backend/tests/integration/cowriter-api.test.ts:16` exercises restricted PostgreSQL privacy, key reuse and adoption. `backend/tests/integration/study-workflows.test.ts:23` covers resumable atomic draft preparation. `backend/tests/integration/multimedia-cowriter.test.ts:20` and `video-source-jobs.test.ts:16` cover scoped media and durable video controls. `frontend/e2e/multimedia-cowriter.spec.ts:61` uses fixtures for authoring through playback. `frontend/e2e/youtube-link-only.spec.ts:28` is a gated real-provider case with previous runs documented in `docs/multimedia-co-writer/VALIDATION.md:26–70`. It covers authorized source grounding and approval, separate from this assessment's 21 adapter/unit checks.

## 20. Architectural gap analysis

Scale: **0** absent, **1** foundational, **2** partial with substantial limitations, **3** functional with improvement opportunities, **4** mature and reliable, **5** meets target. Scores are working-tree architectural maturity for the contributor-facing experience. Runtime metrics are marked Unverified.

| Dimension | Score | Evidence and reasoning |
|---|---:|---|
| Conversational warmth | 2 | Reusable collaborative prompt, but procedural templates and handoffs dominate some states. `cowriter.ts:6`, `study-workflows.ts:783`. |
| Natural-language understanding | 2 | Good bounded discussion and generation; front-door regex can choose the wrong path. `guided-study-cowriter.tsx:316`. |
| Flexible intent recognition | 2 | Semantic manager works only under eligibility and allowlist. `study-workflows.ts:331–352`. |
| Goal-oriented reasoning | 2 | Dated plans and task graph, no cross-workflow goal or proposal negotiation. `cowriter-manager-plan.ts:21,77`. |
| Context awareness | 2 | Study/head/date/profile and recent turns; limited cross-study references. `cowriter-routes.ts:203–245`. |
| Conversation continuity | 2 | Persisted runs and study histories; fragmented resume. `guided-study-cowriter.tsx:69–75,179,437`. |
| Multi-turn clarification | 2 | Useful chat and selected video clarification, with state restrictions and little object memory. `study-workflow.ts:110–114`, `cowriter-routes.ts:216–237`. |
| Attachment support | 2 | Document extraction and source library, few native types. `guided-study-cowriter.tsx:262–284`. |
| Multimodal intelligence | 2 | Real video provider and image generation, separate from unified chat. `gemini-youtube-analysis.ts:108`, `study-images.ts:43`. |
| Agent orchestration | 2 | Durable bounded planning and typed actions; limited collaborative synthesis. `study-workflows.ts:635–753`. |
| Tool accessibility | 2 | Application dispatcher and curated commands; general chat has no tools. `cowriter-manager-tools.ts:269`, `cowriter.ts:47`. |
| Multi-step execution | 3 | Durable multi-day work and conditional specialist tasks, tied to narrow route scope. `study-workflows.ts:434,583`. |
| Error recovery | 2 | Typed issues at the boundaries and some retries; poor conversational integration. `app.ts:38`, `cowriter-routes.ts:304`. |
| Interactive content | 2 | Real confirmation cards and previews without unified per-turn typed artifacts. `guided-study-cowriter.tsx:449–477`. |
| Streaming | 0 | Complete JSON or polling snapshots. `guided-study-cowriter.tsx:99`, `cowriter.ts:45–49`. |
| Study editing | 3 | Structured scope proposals, ETags and approval resets, with brittle targeting. `cowriter-routes.ts:327–383`. |
| Calendar integration | 2 | Slot drafting and scoped move, without flexible search and recovery. `cowriter-manager-tools.ts:56–86`. |
| Contributor oversight | 3 | Exact approvals and review, inconsistent confirmation presentation by operation. `study-publish.ts:10–40`, `study-workflows.ts:681–721`. |
| Security | 3 | Strong inspected permission, RLS and scope controls; live policy/retention and broader ingestion assurance unverified. `database.ts:44–61`, migrations 019 and 021. |
| Observability | 2 | Request IDs, usage, logs and audits; no common user-turn/provider/worker trace verified. `app.ts:34–46`, `study-workflows.ts:577`. |
| Performance | Unverified | Code shows blocking calls, polling, and serial dependencies. Need observed latency and load data. |
| Extensibility | 2 | Reusable domain services, repeated routing and bespoke DTOs across feature paths. `study-workflow-routes.ts:37`, `cowriter-routes.ts:178`. |
| Cost efficiency | Unverified | Budget and cache mechanisms exist. Actual calls per turn, usage mix, cache hits and expenditure unavailable. |

## 21. Root causes of the robotic experience

| Visible symptom | Underlying cause | Change class |
|---|---|---|
| “Choose a study and send again,” unexpected mode or refusal | The feature chooses route and action scope through regular expressions and dropdown state before a common semantic interpretation. Valid operation schemas then require exact IDs, dates and current workflow state. | Architectural. Retain validation and improve intent/target resolution. |
| Context disappears on follow-up, or user sees different histories | The panel joins workflow and study-specific conversations visually. Thread storage, context windows and pending proposals are split. | Architectural. One durable conversation with scoped attachments and artifact references. |
| Template wording, busy states and generic failure banners | State-machine response templates and separate tool outcomes reach the UI before a conversational responder can integrate them. | Architectural plus presentation. Typed results, controlled synthesis and recovery controls. |
| Interface feels like a form | Source controls, workflow steps, confirmations and study selectors sit around the composer. | Cosmetic and structural. Simplify placement while preserving confirmation for material effects. |
| Long pauses | Chat waits for complete provider output; worker outcomes arrive by polling and optional planner/generator calls are sequential. | Delivery and execution architecture. Streaming for safe prose; durable events for verified progress. |

## 22. Architecture modernization options

| Option | Proposed architecture and reuse | Complexity, security, cost and migration | Expected experience |
|---|---|---|---|
| **A. Enhance existing workflow** | Keep both APIs and existing worker. Improve routing fallbacks, clarify UI, retain scoped threads, add warm response templates and a common error mapper. Reuse cards, source controls and Studio. No infrastructure change expected. | Lowest implementation and operations effort. Small regression surface around reclassification and prior-state restore. Prompt improvement can reduce avoidable questions. Two thread stores, restricted manager reach and fragmented attachments persist. | Better entry, language and handoffs. Complex mixed turns and cross-study follow-ups remain uneven. |
| **B. Add a primary conversational layer** | New canonical thread/read model, scoped capability catalog, semantic tool selection, durable receipts and typed artifacts above existing domain services. Reuse PostgreSQL, Node workers, Blob, Azure inference and provider adapters, Studio, workflows and approvals. Replace frontend intent-routing responsibility incrementally. | Moderate application/contract migration and evaluation. Tool authority remains server-side. Keep legacy routes reachable and use feature cohort rollout. Initial SSE can use existing ingress if buffering, timeouts and reconnect are proven. Cost trade-off includes an orchestrator call, with potential savings by avoiding duplicate manager/plan work on simple requests. | One conversation for brainstorming, scoped research, proposals, confirmation and helpful recovery. Existing workflows remain usable as durable tools. |
| **C. Broader agentic modernization** | Shared source registry, policy-aware memory/retrieval, durable task scheduler with isolated media work, multi-tool plans, event replay and richer artifacts. Reuse lifecycle services, approval, KJV, providers, current object store and tested workflow primitives. Replace fragmented orchestration where evidence warrants it. | Highest development/operational effort. Requires tenant retrieval governance, source lifecycle, job isolation, budget data and evaluation. Add a dedicated queue, search index, parser worker or separate compute only when scale, latency or safety measurements justify it. Risk of provider/framework lock-in and increased calls. | Stronger concurrent work, multimodal evidence and cross-session continuity across many tasks. More scope to stabilize before broad rollout. |

## 23. Recommended modernization direction

Start with **Option B**, retain Option A as a near-term fallback, and defer Option C investments until measurements and source requirements justify them.

1. **Establish a conversation contract.** Store ordered user and assistant turns, context pointers, result receipts and artifact IDs in PostgreSQL. Support resume, new conversation and source rights. Define a structured safe outcome with verified side effects before adding generalized writes.
2. **Expose a small, permissioned read and proposal surface.** Pilot plain discussion, scoped study lookup by date/passage, calendar availability, reviewed-source use and selected-section proposals. Bind every involved ID to the authenticated feature scope. Keep vague queries advisory or ask the contributor to disambiguate.
3. **Delegate durable drafting.** Wrap existing workflow plan and draft generation behind one conversational capability with plan preview and exact confirmation. Surface saved revision IDs, failed steps and resumable progress. Retain verified Scripture, source binding and staff review.
4. **Add high-value confirmed operations.** Use the existing move, revision, review and approval APIs. A calendar conflict tool can return permission-safe alternative dates. Publication remains revision-bound with distinct human approval and an explicit final authorization where required.
5. **Unify sources and response rendering.** Reuse current PDF/DOCX and YouTube paths in a source tray. Add typed artifact previews and streaming with safe partial prose. Expand media types and retrieval only after evidence from baseline measurements, policy review and representative scenario evaluation.

Evaluate pilot success against the sixteen scenarios, role and tenant boundaries, stale actions, ambiguous references, interrupted streams and replay, accurate outcome narration, theological review, first useful response, time to saved result, tokens per interaction and safe retention. Any platform component addition should address a measured deficiency or a new isolation requirement.

## 24. Open architectural decisions

- Decide when routine private draft or move commands may execute from clear intent and when an explicit preview/confirm artifact is required. Approval and role boundaries remain authoritative.
- Decide conversation retention and deletion semantics, including prior workflow import, actor access after membership changes, and whether saved artifacts survive deletion of the thread.
- Define the initial retrieval scope for historical studies, church-specific guidance, ministry groups and sermons. Determine whether relational passage/topic matching meets needs before adding embeddings.
- Decide how to represent church-approved translations and teaching rules without implying automated doctrinal approval.
- Decide which source formats warrant durable files, isolated extraction, OCR/transcription and page/time citations. Define source-use and provider retention policies for each type.
- Confirm SSE/proxy feasibility and define fallback polling, event ordering, cancel semantics and no-change versus uncertain outcome.
- Select provider and runtime after measurements, evaluation results, operational fit and procurement/privacy review. Existing model adapters remain viable for the pilot.

## 25. Risks, unknowns, and investigation limitations

- Control-plane metadata verifies resource existence, current reported app state, selected configuration indicators and deployments. It does not prove data-plane inference, process behavior, traffic under load or source tree identity. Reconcile each serving image digest with a signed build/commit record and worker migrations. Release notes are historical and can lag the live revision.
- No tenant DB rows, private provider logs, personal data, deployment secrets, live model responses or production web sessions were accessed. Test and record retention, network private routing, effective grants/RLS, worker scale, backup restore targets, alert delivery and media ACLs through authorized environment evidence.
- No live GCP account query, terms attestation or active service-account grants were inspected. Gemini public URL analysis has adapter/test and recorded provider evidence. Data processing terms, actual retention, cross-cloud location and allowed content classes remain open verification items.
- No latency sample series, price, billing, queue depth, usage distribution, trace sample or retry rate was collected. Obtain sanitized telemetry tied to request/run/operation IDs, provider usage and queue ages. Individual historical smoke results establish feasibility only at their documented scope.
- Direct conversation finalization, job lease recovery, date ownership conflict behavior, and mounted/unmounted UI continuity should remain regression scenarios. The report predicts current behavior by checked paths and does not certify field reliability.
- The compact visual is an existing public demo asset referenced relative to the report. If the Markdown is shared by itself, the textual inspection remains readable and the optional image link needs the existing asset beside it in the same relative layout.

## 26. Sanitized technical evidence and code excerpts

The TypeScript and SQL below are short excerpts or abridgments. Ellipses and placeholders omit ancillary fields and protected deployment details. Sample IDs and text are synthetic. The API prefix in the browser is `/api/v1`; Fastify routes begin with `/v1`.

### Active launcher and routing

`frontend/components/workspace.tsx:71` mounts the shared panel:

```tsx
{data && <GuidedStudyCowriter key={`${session.user.id}:${churchId}`} data={data} session={session}/>}
```

`frontend/components/guided-study-cowriter.tsx:185–196,324–345,377–382`, abridged:

```ts
const savedEdit = !startsNewStudy && !namesVideo
  && /\b(?:add|expand|edit|revise|rewrite|develop|deepen|dive deep|insert|elaborate)\b/i.test(message)
  && (/* study, section, passage or date cues */ !!blockContext);
// If the saved-edit or a video branch matches, sendStudyRequest uses a study URL.
// Otherwise the follow-up stays with the current workflow.
if (showConversation && run)
  void command(`/${run.id}/discuss`, { version: run.version, task: contextual })
else sendInitialMessage(contextual)

const body = {
  conversationId, kind: "chat", task: groundedTask,
  baseRevisionId: current.headRevisionId,
  ...(savedStudyEdit ? { savedStudyEdit: true } : {}),
  ...(selectedBlockId ? { selectedBlockId } : {}),
}
```

### API contracts

| Fastify route or group | Input and result | Evidence |
|---|---|---|
| `/v1/churches/:churchId/study-workflows` GET and `/:id` GET | Actor-private list/configured flag or `WorkflowSummary`, including state/version, messages, plan, mapping, references, manager/orchestration data and readiness as applicable. | `study-workflow-routes.ts:21–35`; `backend/contracts/study-workflow.ts`; `study-workflows.ts:89–115`. |
| Same prefix POST `/chat`, root, `/:id/discuss`, `/setup`, `/prepare`, `/source` | Chat with task and optional study/video scope. Root/setup carry series, reviewed source and time. Discussion supplies version/task. State changes and source binding are command-key deduplicated. | `study-workflow-routes.ts:37–86`. |
| Same prefix POST `/:id/plan`, `/intent`, `/confirm`, `/cancel`, `/retry`, `/erase` | Review plan, approve plan intent, confirm generation with version and hashes, cancel/recover/erase. DTO can include resulting mapped revision and source readiness. | `study-workflow-routes.ts:87–107,157–166`. |
| Same prefix POST `/:id/manager/{attach-image,adjust-image,request-review,publish}` | Task ID and workflow version, plus operation inputs such as base revision, asset/alt text, approver, approval ID, ETag and confirmation. | `study-workflow-routes.ts:108–154`. |
| `/v1/churches/:churchId/content/:studyId/cowriter` | GET status; GET/POST `/conversations`; GET/DELETE `/conversations/:conversationId`; POST `/sources`; POST `/messages`; GET `/requests/:requestId`; POST `/requests/:requestId/adopt`; POST `/actions/{preview,apply}`. | `cowriter-routes.ts:81–383`. |
| `/v1/churches/:churchId/video-sources` | GET list/configuration; POST register URL, primary/supplemental role and optional study; PATCH role; POST analyze, cancel or retry; DELETE source. Analysis accepts a confirmed YouTube mode or authorized transcript input. | `video-source-routes.ts:16–71`. |
| Durable application services | `/content/:id/revisions`, `/review-request`, `/schedules`, `/publish`, `/publish-once`; scoped `/groups/:id/studies` receives content ID and optional remove flag. | `core-routes.ts:181–205,286–310`; `people-routes.ts:73`. |

Representative selected-study proposal request and completed response, abridged. Session cookie, CSRF and idempotency headers are required where applicable.

```json
{
  "conversationId": "10000000-0000-4000-8000-000000000001",
  "kind": "chat",
  "task": "Revise this section to ask an open-ended discussion question.",
  "baseRevisionId": "10000000-0000-4000-8000-000000000002",
  "selectedBlockId": "10000000-0000-4000-8000-000000000003",
  "savedStudyEdit": true
}
```

```json
{
  "id": "10000000-0000-4000-8000-000000000004",
  "status": "completed",
  "result": {
    "text": "Here is a proposed question for the section you selected.",
    "studyEdit": {
      "summary": "Proposed one replacement.",
      "changes": [{
        "placement": "replace_section",
        "section": 0,
        "title": "Discussion",
        "text": "What would it look like to practice this theme together this week?"
      }]
    }
  },
  "error": null,
  "managerPlan": null,
  "managerLedger": { "rounds": 0, "stalls": 0, "completed": [] }
}
```

`cowriter-routes.ts:26,49,178–190,327–349` and `cowriter-study-edits.ts:10–20,100–106`. Adoption is a subsequent POST with `{"confirmedReplacement":true}` and the original `If-Match` ETag. Completed proposal status is not a revision write.

### Authorization, prompt, state and settlement

`backend/src/api/cowriter-routes.ts:31–35,238–245`, abridged:

```ts
requireCapability(member, 'ai:use')
const aggregate = await loadAggregate(client, churchId, studyId, 'content')
await requireEditor(client, aggregate, member)
if (editable) demand(
  ['draft', 'changes_requested'].includes(aggregate.status) && !aggregate.live_publication_id,
  409, 'study_not_editable', 'Use an unpublished editable draft for AI suggestions',
)
while (history.length > 2 && contextBytes() > contextLimit) history.shift()
```

`backend/src/integrations/cowriter.ts:42–60`, abbreviated provider request:

```js
{
  model: configurationSelectedDeployment,
  store: false,
  instructions: cowriterInstructions,
  input: [...history, { role: "user", content: JSON.stringify({ task, context }) }],
  tools: [],
  reasoning: { effort: "none" },
  max_output_tokens: 1500
}
```

The adapter only accepts completed responses with valid message text/usage and explicitly handles refusal, output limit, content filter, invalid provider output and other incomplete states. The workflow adapter instead adds strict `text.format` JSON schemas for `workflow_plan` and `complete_study_day`. Saved study changes and video proposals use dedicated schemas. In the handler, model and post-inference recheck failures can become the request's `submission_unknown` state with a safe error string. See `backend/src/integrations/study-workflow.ts:115–148` and `backend/src/api/cowriter-routes.ts:294–317`.

`backend/src/modules/cowriter-orchestration.ts:4–12`, `cowriter-manager-plan.ts:8–27,77–109`, and `cowriter-manager-tools.ts:269–294` define the application task vocabulary, dependency validation and dispatch. The eligible workflow request inserts separate manager and plan jobs, and the worker runs selected read functions before recording results:

```ts
await reserveJobs(client, run, managerEnabled
  ? [{ kind: 'manager', date: null, request: managerRequest },
     { kind: 'plan', date: null, request }]
  : [{ kind: 'plan', date: null, request }])
```

Evidence: `backend/src/modules/study-workflows.ts:349–352,598–612,635–658`. Key state flow is `plan_queued → planning → direction_review → queued/generating → drafts_saved`, with an additional generation-confirmation state in guided sequences. `failed`, `paused_conflict`, `partially_completed`, `canceled` and `erased` handle divergence. Batch writes require all targeted jobs completed before saving. See `study-workflow-routes.ts:87–107` and `study-workflows.ts:354–445,493–556`.

### Data shape and trust boundaries

| Entity definition | Relevant persisted columns and relationships |
|---|---|
| `cowriter_conversations`, `cowriter_sources`, `cowriter_requests` | Church/actor/conversation and selected aggregate/date, messages JSONB, expiry; bound source text and SHA-256; request key/hash, status/result, usage reservation, source/revision/profile bindings, manager plan/ledger, optional block context. Forced RLS matches church and actor. Migrations `019_study_cowriter.sql:1–36`, 020, 036, 040, 046. |
| `study_workflows`, `study_workflow_sources`, `study_workflow_plans`, `study_workflow_jobs`, `study_workflow_commands` | Private versioned run with actor, source, profile, date/timezone, plan and confirmation JSON, messages, mappings and expiry. Source text/reference allowlist, immutable plan artifact/hash, jobs with lease and prepared payload, command keys and input hashes. Later fields include selected study, graph/ledger, and evidence hashes/IDs. Migrations `021_guided_study_workflows.sql:1–52`, 023–024, 033–034, 036–040, 041, 050. |
| `church_ai_guidance_revisions`, `provider_budgets`, `sources`, `provider_source_reviews` | Guidance snapshot and version at church scope, usage counters, reviewed origin spans, sermon connection, rights/provenance and recorded source review. Migrations `001_core.sql`, `002_providers.sql`, `032_cowriter_guidance_series.sql:6–21`. |
| `study_video_sources`, `study_video_jobs`, `study_video_use_decisions` | Actor/scoped source relationships, canonical ID, title/duration/eligibility, status, analysis JSON and cache key/expiry, encrypted temporary cues, jobs/leases, versioned decisions. Tenant RLS plus endpoint checks. Migrations `049_study_video_sources.sql:1–40`, 050–052. |
| `series`, `slots`, `aggregates`, `revisions`, `approvals`, `schedules`, `publications`, `study_workflow_reviews` | Calendar date/time/timezone and assignees; plan/content heads tied to slots; immutable revisions with content hash and source snapshot; review and exact-revision approval; scheduled and live publication. Migrations `001_core.sql`, 006, 011, 016–017, 034, 042–048. |

### Source and publication anchors

- **Browser file extraction:** `frontend/components/guided-study-cowriter.tsx:262–284` verifies extension/size, calls `pdfjs.getDocument` and `getTextContent`, or `mammoth.extractRawText`, then sends extracted text. The endpoint accepts reviewed and rights-confirmed text and hashes it. See `backend/src/api/study-workflow-routes.ts:62–71`.
- **YouTube:** `backend/src/integrations/youtube-source.ts:48–75` queries a fixed provider video metadata path using a canonical ID; `gemini-youtube-analysis.ts:119–149` sends `fileData:{mimeType:'video/mp4',fileUri:youtubeWatchUrl(videoId)}`, checks audio usage and validates structured results. `backend/src/modules/video-sources.ts:235–247` requires rights, policy, public playback and permitted duration.
- **Writing and editing:** `backend/src/modules/study-workflows.ts:443–487` validates all required jobs, materializes private slots and saves a source-bound revision. `backend/src/api/cowriter-routes.ts:335–349` verifies source/profile/base revision, then applies the structured selected-study edit through `saveRevision`. `backend/src/modules/save-revision.ts:57–62` inserts a revision and resets aggregate approval.
- **Scheduling and publication:** `backend/src/modules/study-lifecycle.ts:73` enforces lifecycle authority and slot ETag. `backend/src/modules/study-publish.ts:10–40` checks the exact current revision and approval/hash, runs video validation, publishes through the schedule path, and verifies the persisted publication record before returning success.

## 27. Source file reference index

| Area | Repository locations |
|---|---|
| App and transport | `package.json`, `frontend/package.json`, `backend/package.json`, `Dockerfile`, `.github/workflows/check.yml`, `frontend/next.config.ts`, `frontend/lib/api.ts`, `backend/src/app.ts:34–60`, `backend/src/integrations/http.ts:24–46`. |
| Active panel and Studio | `frontend/components/workspace.tsx:55,71`, `guided-study-cowriter.tsx:25–127,130–293,295–489`, `study-cowriter.tsx:43–244`, `cowriter-menu.tsx:4–14`, `cowriter-manager-status.tsx:6`, `content-editor.tsx:429,553,625,661`, `unified-plan-editor.tsx:47,84`, `modular-study-builder.tsx:50`, and `draft-study-preview.tsx` under `frontend/components/`. CSS in `frontend/app/study-creator.css:72–164` and `frontend/app/studio-stages.css:84–86`. |
| Co-Writer backend | `backend/src/api/cowriter-routes.ts:26–49,81–383`, `cowriter-actions.ts:10–59`, `study-workflow-routes.ts:21–166` under `backend/src/api/`. `backend/src/modules/study-workflows.ts:72–122,134–232,235–433,434–573,583–794`. |
| Inference and specialist paths | `backend/src/integrations/cowriter.ts:5–65`, `study-workflow.ts:18–148`, `workflow-runtime.ts:6–12`, `ai.ts:39–40,77–129`. `backend/src/modules/cowriter-manager-plan.ts:8–183`, `cowriter-manager-tools.ts:18–294`, `cowriter-orchestration.ts:4–109`, `cowriter-study-edits.ts:10–107`, `study-memory-verses.ts:4–17`. |
| Identity, lifecycle and data | `backend/src/auth/session.ts`, `backend/src/infrastructure/database.ts:44–61`, `backend/src/api/core-routes.ts:105–124,160–310`, `people-routes.ts:18,73`, `study-adaptation-routes.ts:14–16`, `provider-routes.ts:163–197,345–365`. `backend/src/modules/save-revision.ts:10–70`, `study-lifecycle.ts:13–73`, `study-publish.ts:10–40`. Migrations indexed above. |
| Multimedia and queues | `backend/src/api/video-source-routes.ts:16–71`, `study-image-routes.ts:21–87`, `backend/src/workers/worker.ts:1–23`, `video-source-worker.ts:30–200`, `publication.ts`, `backend/src/modules/video-sources.ts:33–307`, `video-use-policy.ts:7–61`, `cowriter-video-evidence.ts:25–187`, `cowriter-video-edits.ts:31–176`, `study-video-segments.ts:11–100`. `backend/src/integrations/ingestion.ts:25–55`, `transcription.ts:24–35`, `youtube-source.ts:8–75`, `gemini-youtube-analysis.ts:35–155`, `video-transcript-analysis.ts:29–127`, `study-images.ts:13–72`, `study-image-storage.ts`, `study-speech.ts`, `study-audio-storage.ts`. `frontend/lib/video-sources.ts:63–140`, `frontend/components/video-source-panel.tsx:37,120`, `study-video-player.tsx:30,83,90`. |
| Supporting design and release records | `deploy/azure/README.md:18–49`, `deploy/azure/ci-cd-process.md:38–137`, `deploy/azure/study-image-rollout-20261111.md:3–32`, `deploy/azure/ux-flow-release-20261123.md:13–19`, `docs/multimedia-co-writer/RELEASE.md:20–88`, `VALIDATION.md:3–72`, and `research/Agentic Research/2026-11-09-study-cowriter-orchestration/`. |
| Validation sources | Unit files `backend/tests/unit/{cowriter-orchestration,cowriter-manager-plan,video-source,study-video-segments,gemini-youtube-analysis}.test.ts`. Prior integration and browser cases listed in §19. |





