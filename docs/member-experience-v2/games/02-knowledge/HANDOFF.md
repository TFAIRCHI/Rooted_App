# G01 KNOWLEDGE simulation handoff

## Scoped repair: editor fit at 320px (implemented; parent browser check pending)

QA r3 reported default editor heights of 1040px (Question), 995px (Answers), 962px (Source), and 1085px (Play preview). Repair is limited to Knowledge TSX/CSS and this handoff: compact task selector, separate question metadata/order, single-answer editing, separate source/explanation/review, and short paged Help. Scoring, question/choice IDs, order controls and review validation must remain intact. Parent owns browser/build validation.

This section supersedes the earlier four-button editor and floating Help descriptions below. `Editor task` is now a native select with `Question`, `Question details`, `Question order`, `Answers`, `Source`, `Explanation`, `Review & permission`, and `Play preview`. Invalid preview adds `Preview checks`: one numbered error at a time, `Previous issue` / `Next issue`, and `Edit this item` routing to its question (review errors open the review task). No error list stacks below the form. Default question 2 still requires human review; valid preview still uses unchanged validation and scoring.

Repair source SHA256: `knowledge.tsx` = `A9722485756D0D3D93C168CA528FE7FC9DFAE7162D4EACBBC79E5AAFA00E48D5`; `knowledge.module.css` = `1395E5B88ED52679E13AC6A73B8AD82699BE9DA030BF7B6CD9E60722FF7F6F29`.

Follow-up optional long-state repair: `Review answers` now opens a dedicated results review screen in place of the score panel. `Review question` selects any question; `Review section` selects `Answer`, `Explanation`, or `Source`. Every full answer/source/explanation remains available, one section at a time. `Back to results` restores unchanged score/count selectors and `Play again`. Restart clears review state. Focused lint after this change passed (exit 0, no output). Parent owns this newly identified expanded-state browser fit check.

`Edit question` lists question numbers. `Question` only edits the stem; metadata moves to `Question details`; reorder/add/remove moves to `Question order`. `Answers` has `Edit answer`, `Answer text`, and `This is the correct answer`, editing one stable-ID answer at a time; `Add answer` / `Remove answer` preserve 3–4-choice behavior. Source, explanation, and review/permission are separate screens. `Help` replaces the task area with one short page and `Back` / `Next`; `Close help` restores the previous task. No floating or scrollable Help panel is rendered.

Verification: focused Knowledge ESLint passed (exit 0, no output), including final rerun after the validation-page routing adjustment. No browser, build, score rerun, or fit result is claimed here. Parent should test all task values at 320×844 with final shared chrome; answer 4 after adding, question-order controls, question 2 review, failed preview issue pagination, valid preview, and all 4 editor Help pages. Routine default screens use compact spacing and native 44px controls; custom textarea input remains intentionally editable/resizable.

## Owner-authorized plain-language refinement (current implementation)

G01.1 owner-approved baseline was refined before G02, within the same three owned files. The earlier implementation/verification record below is historical; descriptions of decorative sidebars and old button labels are superseded by this section.

- Single compact heading with a Help disclosure. Scoring formula, provenance, permissions context, keyboard instructions and memory/rank separation moved into Help.
- Intro uses `Start`. Each gameplay screen shows one question and its choices, with `Check answer`, `Skip`, and `Hint`. On submission, choices are replaced by the locked outcome, correct answer, selected wrong answer where applicable, visible source and `Next question` / `Results`. Explanation remains available under `Why this answer?`.
- Removed decorative seal, trail, sidebar, repeated headings, large facts and footer. Results retain score, count, optional answer review and `Play again`.
- Editor uses four visible step buttons: `1 Question`, `2 Answers`, `3 Source & review`, `4 Play preview`. Only the selected category renders. A compact select chooses which question to edit. Full reorder/add/remove, choice editing, metadata, source, review and permission checks remain. Preview validates/applies all edits and renders the actual player; form and player never stack.
- No score, fixture, shuffle or validation algorithm changed. Semantic native controls, visible focus, minimum 44px controls and reduced-motion rules remain. Responsive reflow has no fixed height or content clipping; expanded Help/answer review and long custom text may require intentional scrolling.

Refinement verification: `node node_modules/eslint/bin/eslint.js frontend/components/design-preview/knowledge.tsx` from worktree root: **PASS, exit 0, no output**. Only own focused lint was run as requested. Parent owns consolidated typecheck/build/browser checks and final 320×844 / 1440×900 viewport evidence. Earlier DOM score results below describe the unchanged scoring behavior; old label-based DOM checks were not rerun against this refinement.

Parent browser selectors now use `Start`, `Skip`, `Hint`, `Results`, `Play again`, and the four editor step labels. To preview the existing illustrative second question, choose question 2, open Source & review, check Human review complete, then Play preview. Validation failures keep the current editor screen with messages; invalid edits do not replace the running preview.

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
