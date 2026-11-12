# Study Co-Writer target status — 2026-11-12

**Verdict: the master-prompt outcome is incomplete.** The `study-image-20261111-1` release adds an independently usable study image generator to the content editor. The owner generated one live image. That proves the image path can reach the provider and display a candidate; it does not prove image editing, attachment, approval, public rendering, or Co-Writer orchestration. The owner reports no visible Co-Writer change after rollout.

The 1.2.16 orchestration increment added a persisted typed graph, task progress, three-week draft batches, reference checks, and supported quiz/matching activities. These are useful foundations. They do not yet satisfy the master prompt's success definition: one broad request in the existing Co-Writer that dynamically coordinates specialists and performs all authorized operations with verified results.

| Target capability | Present source evidence | Remaining gap |
|---|---|---|
| One Co-Writer experience | `guided-study-cowriter.tsx` handles planning; `study-cowriter.tsx` handles a selected study. | Unify intent, context, actions, progress, and result cards in one conversational surface. |
| Magentic-style manager | `cowriter-orchestration.ts` persists a graph and chooses a few roles with regular expressions; `study-workflows.ts` advances known source/plan/draft checks. | Model-assisted intent/decomposition and structured progress ledger, dynamic specialist selection, bounded replan/stall detection, safe parallel reads, serial writes, and verified final synthesis. |
| Specialist coverage | Curriculum drafting, allowlisted KJV/source checks, quiz/matching, calendar date check, and publication readiness exist in limited form. | Approved-study retrieval and claim provenance; actual theological/answer review with human holds; memory verse selection; authorized multi-study edit and reschedule tools; complete publishing handoff. |
| Visual agent | Private image tasks, Azure provider, Blob assets, revision attachment, and public image route exist in `study-image-routes.ts` and the editor `StudyImages` component. | The Co-Writer graph still creates a visual task as `failed/capability_unavailable`; it cannot request, preview, edit, or attach an image through the Co-Writer. |
| Approval/publishing | Readiness is read from persisted study and approval state; existing study UI contains guarded approval/publication actions. | Co-Writer cannot create a review request or invoke authorized publish from a natural-language instruction. Publication must remain behind existing human review rules. |
| Durability and UX | PostgreSQL jobs, task status, retry/cancel, refresh/resume and a progress list exist for guided work. | General manager checkpoints, dynamic partial recovery and coherent changed-object links/diffs across all tools are incomplete. |
| Release evidence | Migration, API/worker/frontend revision health, managed-identity Blob access, provider preflight, and one live image generation were reported by the owner. | No recorded end-to-end broad Co-Writer journey, image edit/attach/publication, live multi-role quality review, adversarial/cost evaluation, or rollback drill. |

## Remaining implementation sequence

1. Build the manager/tool boundary on the existing TypeScript, PostgreSQL, and worker path: typed authorized reads/writes, bounded plan revisions, artifact verification, checkpoint/retry semantics, and manager tests.
2. Connect the visual task to the current private image workflow. A Co-Writer image request must create a task, show its candidate, and attach a chosen asset through a guarded new study revision.
3. Connect other requested specialist actions: approved-study research, doctrinal and answer checks, memory verse, activity, multi-study edit/calendar, approval request, and guarded publication. Preserve current permissions and human review.
4. Present one Co-Writer flow with live plan/progress, saved object links, preview/diff, partial results, and refresh/resume. Remove misleading `capability_unavailable` for connected tools.
5. Pass the master prompt's representative journeys and failure cases in local integration/browser tests, then run a controlled live church pilot with pastoral review, usage/cost observation, and rollback evidence.

The separate image pilot is valuable progress, but **do not mark phase 4 visual orchestration or phase 7 master-prompt acceptance complete** based on a standalone image generation.
