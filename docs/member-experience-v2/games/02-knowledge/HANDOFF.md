# G01 KNOWLEDGE simulation handoff

Implemented against TASK-G01-r1, own SPEC, design-simulation-v1 and game-contract.ts v1. No individual commit; shared worktree integration belongs to ORCH.

## Changed files

- `frontend/components/design-preview/knowledge.tsx`: named `KnowledgeSimulation({ editor?: boolean })` client component; five-question immutable demo fixture v1; deterministic choice shuffle retaining correct IDs; pure validation helper; actual manual editor and isolated applied preview.
- `frontend/components/design-preview/knowledge.module.css`: paper study-desk canvas, numbered progress trail, distinct answer states, side-by-side explanatory margin, responsive editor and mobile layout, focus/reduced-motion rules.
- This own handoff.

No shared files, APIs, production routes, authorization, gallery navigation, schemas or publishing paths changed.

## Delivered interactions and acceptance

- Instructions/start; five actual questions with native keyboard/touch radio selection; validation on empty submission; passage-reference hint without score deduction; correct/wrong/unanswered feedback; source/explanation after submission; locked committed answer; next/results/replay; expandable final study notes.
- Correct = 1, incorrect/unanswered = 0; shared normalizedScore. No speed/streak/difficulty multipliers. Demo-only score and separate memory self-report explained in results; no rank writes or fabricated placement.
- Editor: question list, reorder, add/remove (5–10 required to apply); stem, 3–4 unique choices, exactly one correct choice, explanation, source, category, difficulty, optional sermon tag; interpretation reviewer attestation; translation/content permission attestation. Draft edits do not alter the running game until valid apply restarts the real playable preview. Right/wrong states use actual answer selection and submission.
- Default interpretation is visibly illustrative and unapproved. Its editor review checkbox starts unchecked, so applying edited content requires explicit demo reviewer attestation. This does not constitute church approval.
- Native fieldsets/radios, visible focus, 44px buttons, wrapping 320px layout rules, no required animation, polite status feedback. Browser viewport/keyboard/touch inspection remains with consolidated parent pass.

## Verification commands and exact outcomes

Scoped source reads included root-installed Next guide `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`; frontend node_modules documentation path was absent.

One targeted verification batch via PowerShell here-string piped to `node`, using installed TypeScript transpileModule + JSDOM + React Testing Library. Module was loaded in memory with CSS and shared normalizedScore stub matching contract; no persistent test file or dependency changes.

Final batch: **PASS**, exit 0. Verified:

- Five fixture questions; repeated shuffle yields identical arrays and preserves exactly one correct option ID.
- Valid reviewed fixture accepted; duplicate choices (case-insensitive), fewer than five questions, missing correct ID, absent review, absent permission rejected.
- Empty-submit message; passage hint source; all radio options disabled by submitted fieldset; passage explanation visible after submission; replay returns to instructions.
- Complete actual UI runs: 4/5 = **800**, 0/5 = **0**, 5/5 = **1000**.
- Editor rejects unreviewed application; reviewer attestation plus manually edited stem applies; edited question appears in actual playable preview.

Two harness adjustments during that batch: disabled fieldset must be asserted using `matches(':disabled')` rather than element.disabled; decorative answer letters were marked aria-hidden so accessible radio names match choice text. Final harness emitted one CSS-module mock className warning; no production CSS was loaded in JSDOM. CSS font fallback was subsequently made explicit; no logic changed after passing batch.

## Limitations / remaining work

- Parent must run consolidated typecheck, lint, build, real-browser integration, 320px overflow, keyboard/touch and reduced-motion checks. No claim those passed here.
- Unanswered scoring, list reordering and all add/remove boundaries are implemented but were not separately exercised in the targeted DOM batch.
- Owner-approved church sermon evidence/content was not supplied. Second question is explicitly illustrative interpretation with cited Matthew 6:19–21 evidence, not an approved sermon or invented church asset. Human review and actual authorized sermon content remain necessary before any production release.
- Permissions/reviewer controls are local demo attestations, not live workflow or publication authorization. No persistent storage, rank, authentication or release behavior is simulated.
- Proposed palette/type remains subject to owner review.

Parent integration: import `KnowledgeSimulation` from `./knowledge` in the protected gallery and pass `editor` for workshop mode. Parent owns server authorization before import/render, gallery integration, consolidated checks and deployment.
