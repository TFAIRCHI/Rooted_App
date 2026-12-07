# Capability registry

**Status:** Proposed. Named handlers under Existing seam refer to inspected application code. Registry names and schema types are new contracts.

## Registration and dispatch

Each registration defines `name`, `schemaVersion`, strict input/output parsers, `describe`, `authorize(context,input)`, `effect`, `confirmation`, `idempotency`, `expectedErrors`, deprecation state, job policy, and response projection. Keep model-facing read/propose entry points separate from confirmed execution handlers. Scope is injected from the authenticated actor, thread and church. Handles are resolved against the allowed set and reauthorized under locks at execution. The model sees only capabilities eligible in the current role and state. Backstop checks deny unknown tools, extra fields, unbound identifiers, duplicate/conflicting proposals, expired clocks, and over-budget tool loops.

Shared types: `StudyRef={id,revisionId}`; `SlotRef={id,etag}`; `LocalTime={date,time,timeZone}`; `SourceRef={id,representationId,hash}`; `GroupRef={id}`; `PassageRef={book,chapter,verses,translation}`; `Page={limit,cursor?}` with bounded page size. Returned refs also carry version and safe display label where meaningful. All lists, text and ranges have explicit bounds in the implementation schemas. All outcomes use the envelope below. Access failures use equivalent outward responses for missing and invisible records where disclosure would matter.

| Capability | Strict input → safe data output | Authority and effect | Confirmation and idempotency | Safe issue codes and existing seam |
|---|---|---|---|---|
| `study.search` | Query, passage/topic/date/group filters, page → visible study summaries, match reasons, cursor | Workspace access and per-study visibility; read | None; safe repeat, cursor scoped | `query_invalid, ambiguous_scope`; `core-routes.ts` scoped reads, `cowriter-manager-tools.ts:18–62` |
| `study.get` | Study/revision ref → permitted fields, blocks, status, provenance | Underlying study visibility and revision rights; read | None; revision-pinned | `not_available, stale_ref`; aggregate/revision reads in `core-routes.ts:181–185` |
| `study.history_lookup` | Passage intervals, topic terms, optional date/group scope and page → approved/published matches with versioned excerpts | Tenant plus group/publication visibility; read | None; snapshot/cursor | `query_invalid, ambiguous_passage`; extend manager SQL via permissioned repository |
| `scripture.resolve` | Passage, requested translation → canonical reference, permitted verse text, provenance or unsupported translation | Authenticated allowed corpus access; read | None; corpus-version cache | `invalid_reference, unsupported_translation, range_limit`; bundled KJV resolver |
| `guidance.get` | Optional purpose → permitted guidance excerpt and revision | Current church and AI rights; read | None; version-pinned | `guidance_missing, unavailable`; `study-workflows.ts:117`, `provider-routes.ts:163–174` |
| `sermon.search` | Query, optional date/passage, page → reviewed metadata/source refs | Sermon/source visibility and rights; read | None; scoped cursor | `source_unreviewed, rights_required`; provider source list and workflow library binding |
| `calendar.availability` | Local range/timezone and optional group/series → authorized slots, conflict types and feasible dates | Scoped workspace and calendar visibility; read | None; timestamped snapshot with recheck at write | `invalid_zone, ambiguous_date, unavailable`; `cowriter-manager-tools.ts:56–86`, `study-lifecycle.ts` |
| `group.lookup` | Label/term and page → accessible group refs, display label and allowed operations | Group visibility, no member-list projection by default; read | None; scoped cursor | `ambiguous_group, unavailable`; `people-routes.ts:20,73` |
| `plan.weekly_propose` | Goal, date range/timezone, audience, source and resolved refs → plan artifact and assumptions or job | AI plus eligible planning scope; private proposal | None for proposal; tool-call key and source/profile snapshot | `missing_grounding, date_conflict, output_invalid`; `WorkflowModel`, `study-workflows.ts:288–382` |
| `study.draft_propose` | Objective, date, audience, refs, source and optional plan item → staged draft/operation ref | Write eligibility for intended target, AI, source rights; private proposal | No write confirmation for staging; stable operation key | `source_stale, unsupported_reference, provider_unavailable`; complete-day generation |
| `study.draft_save` | Reviewed staged artifact or plan version, target/assignee, expected refs → slot/study/revision receipt | Publish-independent editor/assignment and series authority; private write | Clear recorded intent and existing confirmation rules; stable key per draft and locked target | `slot_conflict, stale_plan, validation_failed`; `commitDrafts`, `saveRevision` |
| `study.generate_batch` | Plan version, ordered day refs, requested commit mode → job, step refs and aggregate/per-day receipts | Same as planning/draft save for actual writes; durable staging or confirmed private writes | Confirm exact plan; per-day keys plus parent plan key; explicit atomic vs staged policy | `partial, budget_limit, submission_unknown`; existing workflow jobs, leases and commit |
| `study.revision_propose` | Exact study/base head, block IDs or supported fields, desired change → validated patch and diff | AI and editor on editable study; private proposal | No write; prompt fingerprint and version | `ambiguous_section, unsupported_patch, stale_base`; `cowriter-study-edits.ts:26–106` |
| `study.revision_apply` | Proposal ref/version, head and ETag → new draft revision receipt | Editor, exact scope and lifecycle; consequential write | Required; proposal digest and atomically consumed operation key | `stale_base, permission_changed, source_changed`; `cowriter-routes.ts:327–383`, `saveRevision` |
| `study.component_propose` | Study/block or plan item, type discussion/reflection/application/activity/memory verse, goal, passage refs → typed component proposal | AI plus target scope; proposal | None until revision apply; operation fingerprint | `invalid_activity, reference_unverified, scope_mismatch`; workflow schemas, `study-memory-verses.ts` |
| `image.generate` | Prompt, target, optional authorized existing image, disclosed rights → candidate asset job | AI, image flag, edit authority, rights and quota; provider job | Explicit request/rights and separate attachment approval with alt text; key per generation, retry guarded | `image_disabled, budget_limit, submission_unknown`; image task routes and worker |
| `video.analyze` | Scoped source, selected mode, rights and exact representation → durable job or authorized cache hit | AI, source eligibility and versioned platform/church rights; provider job | Explicit source consent/analysis action as required; canonical input signature and job key | `video_unavailable, transcript_missing, provider_rate_limit`; `video-sources.ts:191–247` |
| `video.segment_propose` | Study/revision, eligible evidence IDs and placement intent → validated range, rationale and diff | Editor and approved source access; proposal | None until adoption; evidence version cache/key | `no_matching_range, evidence_expired, source_ineligible`; `cowriter-video-edits.ts` |
| `group.assignment_propose` / `group.assignment_apply` | Study/group and assignment change → impact preview; confirmed proposal + expected scope → assignment receipt | Group management plus study/distribution rules; proposal then consequential write | Preview then confirm; operation key and re-read relationship/version | `group_unavailable, visibility_conflict, permission_changed`; `people-routes.ts:73` |
| `calendar.move_propose` / `calendar.move_apply` | Study/slot + destination local time/group → conflict or alternatives/preview; exact confirmed proposal → moved receipt | Slot lifecycle, series and editor authority; proposal then consequential write | Required; slot/version/source recheck and command key | `slot_conflict, stale_slot, prohibited_state`; `cowriter-actions.ts`, `moveStudy` |
| `review.request` | Study/revision, eligible approver, note, confirmed proposal → review request ID/status | Editor and review authority; notifying write | Preview and confirm; idempotency by exact revision and command | `approver_unavailable, revision_changed, already_pending`; `study-review-request.ts` and core route |
| `approval.status` | Study/revision refs → current approval/review/publication state and permitted next steps | Read authority for study and status; read | None; revision-bound read | `not_available, stale_revision`; `study-workflows.ts:89–115`, core review endpoints |
| `publication.schedule` | Approved exact revision, approval, ETag, delivery time/group → scheduled publication receipt | Publication scheduling, policy and domain checks; externally consequential | Explicit confirmation; stable schedule key, revalidate approval | `approval_required, format_invalid, policy_restricted`; `core-routes.ts:286–305` |
| `publication.publish` | Approved exact revision, approval, ETag and confirmed proposal → publication ID or authoritative status | Publication authority and current human approval; externally visible | Explicit scoped confirmation, no conversational auto-batch; key plus native dedupe | `approval_required, approval_stale, publication_unknown`; `publishApprovedStudy` and publication worker |

Paths in the table refer to `backend/src/{api,modules,integrations,workers}` by existing responsibility. First rollout exposes reads and private proposals. Confirmed write hooks are route-invoked, with generated confirmation UI; a model can propose the next operation but cannot supply confirmation. The rollout does not expose self-approval, destructive actions or arbitrary tools.

## Standard operational outcome

```ts
type Outcome = {
  schemaVersion: 1
  operationId: string
  correlationId: string
  status: 'succeeded' | 'clarification_required' | 'confirmation_required'
    | 'missing_information' | 'permission_restricted' | 'unsupported'
    | 'conflict' | 'partial' | 'recoverable_failure' | 'unrecoverable_failure' | 'unknown'
  effectState: 'none' | 'staged' | 'committed' | 'partial' | 'unknown'
  safe: { code: SafeCode; explanation: string; missing?: SafeField[]; options?: RecoveryOption[] }
  retry: { mode: 'none' | 'resume' | 'retry_safe' | 'reconcile_first'; afterMs?: number }
  changes: VerifiedChange[]
  artifacts: VisibleArtifactRef[]
  data?: ParsedCapabilityData
}
```

`VerifiedChange.kind` distinguishes `draft_saved`, `revision_saved`, `slot_moved`, `group_assigned`, `review_submitted`, `revision_approved`, `publication_scheduled`, and `published`. A stuck or staged item does not appear as committed. Each change binds a safe ref and version to a committed operation. Unknown outcomes can contain independently proven earlier changes and an explicit unknown remainder. Stage events such as `source_checked` or `draft_staged` are separate from changes.

| Failure example | Verified data and conversational handling |
|---|---|
| Calendar conflict | Return safe conflict scope and a fresh list of allowed next slots. Present date choices, avoid exposing a restricted competing title. No move receipt. |
| Video evidence unavailable | Return source capability state and permitted alternatives such as attaching authorized notes, trying another eligible recording, or authorized transcript if offered. |
| Approval required | Return per-study permitted status and review route. Show which drafts are saved and which need review. A successful review request never renders as approval. |
| Timeout after possible commitment | Return reconcile-first and a stable operation ID. Disable duplicate confirmation until authoritative lookup resolves. |
| Provider unavailable during recovery | Display deterministic text derived from the safe status, verified effects and recovery choices. Persist it in the canonical thread. |

Offer the safe projection to the conversational responder. Guard factual effect narration with receipt-bound renderers, scoped result facts, and action options selected from the outcome. Do not stream tentative success phrasing. Internal exceptions, provider IDs and sensitive state stay in restricted logs. Application error mapper should adapt Fastify status and legacy string/ledger errors to safe codes, default to uncertain or generic safe failure when effect is unproven, and record explicit evidence for any claimed effect.

## Rooted Intelligence capability extension pattern

The actor-private conversation, model adapter, recovery budget, and tool dispatcher are shared. Study Co-Writer supplies the product prompt and context. Use `backend/src/modules/intelligence-capabilities.ts` to register a domain capability, then compose it into the existing catalog in `cowriter-v2-capabilities.ts`.

1. Define a stable qualified ID, owning domain, description, version, input schema and output projection. Use a deterministic read or a proposal handler. Declare permissions and configuration gates on registration.
2. Expose only the fields the provider needs. Resolve entities from the actor and church scoped transaction, recheck resource authority, and call the same business service used by the traditional interface. The registry checks configured availability both at discovery and dispatch.
3. Let the provider request another authorized domain with a semantic discovery decision. Each turn has at most three primary calls. The final decision exposes proposal tools only, so the model can stage a result after two preparatory steps. Persist domain choices and reauthorized resource references with the conversation.
4. Return a safe result or a typed proposal. For a write, the handler stages an exact action and digest. Final confirmation reloads the actor-private proposal and checks tenant, actor, resource, expiry and revision before calling the native command. A durable request returns a queue receipt; a saved revision returns the authoritative revision ID.
5. Extend the artifact contract with a versioned kind or backward-compatible optional fields. Render only validated, server-defined content and use the existing confirmation endpoint. Add a domain registration unit test, authority and stale-state tests, and a representative conversation using the real provider where needed.

The existing catalog includes Study, Scripture, Church Guidance, Sermons, People and Groups, Calendar, Media, Editorial Review and Publishing. Study references and managed-group references are separate from the canonical conversation record, and a discovered domain can carry forward without locking the conversation to it. Existing structured or externally visible operations keep their native policies.

## Adaptive execution

Simple advice can finish in one provider request. For a single application objective, a read and a proposal can finish in two. Frequently used, permission-filtered reads are visible without domain expansion. The model can collect up to three independent registered reads in one decision, with at most six reads per turn. Database reads remain ordered through the actor-scoped conversation transaction to keep mutable resource focus deterministic. Identical reads are reused within a turn.

A turn uses at most three primary requests with the existing token reservation. The final decision exposes proposal tools only. The private retry checkpoint retains bounded read descriptors and previously discovered domains. On an explicit retry, those reads are reauthorized and refreshed before the next model call. The checkpoint never replays writes or confirmation. Larger generation and media tasks continue to use confirmed existing background workflows.

Group plans reuse the managed-group lookup and reauthorize the exact group at staging. The plan service verifies its Bible references. Blank drafts reuse calendar slot creation and native content creation atomically. Attaching a video to a revision uses the existing source binding service inside the authorized revision transaction. The selected range is checked against current analysis, and the new component enters native video review.

## Scripture-first authoring

Plan versions use the persisted turn ID, and items use their immutable date within that version. A sparse revision resolves the date, ordinal or exact unique title. Supplied selectors must agree. The proposal-based draft operation freezes the exact active plan hash and version. It can ground the jobs in verified KJV Scripture without marking an external source reviewed. Source-grounded requests still require their appropriate source and permission.

Keep native worker orchestration and private-only calendar placeholders. A date and time produce the native calendar record and never schedule publication. The default proposed time is 09:00 in the church timezone, and the exact preview can be changed before approval. The native worker persists the plan reference and KJV passage digests in the revision source snapshot.

## Durable execution extension playbook

The conversation is the source of the objective. Its task has an actor, church, origin thread, stable ID, owning domain, capability and version. Task rows use forced RLS and cascade with thread deletion. Scheduler discovery returns queued keys only. A handler receives validated payload after an atomic claim, originating-session validation and a current membership and permission check.

1. Register discoverable reads and proposals through the existing capability registry. Keep natural-language discovery and authorization in the same conversational path. Resolve injected resource references using the native authorized service.
2. For durable work, register a versioned handler in the worker composition with a Zod payload contract and explicit church permissions. Enqueue through the domain service from the scoped transaction that establishes the objective or confirms the exact proposal. Use stable IDs or native idempotency keys. Put opaque source or operation IDs in the payload and keep bytes and credentials out of it.
3. Record dependencies using typed domain references. Recheck current permission, resource version and source provenance before provider calls and before persisting any result. Use the originating turn for progress, safe projections and typed artifact events. Persist an authoritative domain receipt before claiming a saved effect.
4. Bound elapsed time, task attempts, reads and provider usage. Conversation continuation receives one additional three-call phase, reserves the church budget and refreshes authorized reads from the retained checkpoint. Unknown or interrupted effects are reconciled by their owning service before possible retry. This worker intentionally avoids replay after losing a claim. Cancellation and deletion prevent later turn settlement.
5. A proposal pauses for existing confirmation. Publication, approvals and external delivery still require their native checks. For domain tests, register one synthetic handler, validate its input and scope, race two claims, exercise expiry or cancellation, and verify the final artifact and native audit or receipt. Test-only registrations stay out of the runtime catalog.

The worker can run the conversation handler and register additional domain handlers without adding another model orchestrator. Domain-specific durable media ingestion still needs a scoped staging store and timeline checkpoints before long media is admitted.

### Persistent context across longer conversations

Turn results can retain a bounded, versioned checkpoint of older objective references. The context assembler retrieves the original turns and rechecks their visibility. It contributes up to seven short contributor objectives outside the recent five-turn window and keeps planning references independent. A plan can be recovered after leaving the normal 20-turn window. Historical objectives never constitute approval. General typed pinning across domains is still broader than this implementation.
