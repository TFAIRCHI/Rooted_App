# TIMELINE G01 handoff

## G01.2 focused Help fit repair

Independent parent QA measured Help → About this demo (`sources`) at 908px in the 320×844 viewport after shared spacing repairs; other Timeline states passed. Split its existing four paragraphs into two native selector topics: About this demo (`sources`) retains biblical sources and review disclosures; Editing and versions (`editing`) retains original/playing versions, local-only unpublished edits, editor instructions, and active-turn isolation. All existing text is preserved. Gameplay, editor logic, CSS, and 44px controls are unchanged. Parent should recheck these two topics on the exact artifact; this role did not run a build or browser.

Focused lint: `node node_modules/eslint/bin/eslint.js frontend/components/design-preview/timeline.tsx` — PASS, exit 0, no output. Source is frozen for parent verification.

## Owner-approved G01.1 refinement

Supersedes the original presentation notes below. Only the same owned TSX/CSS and this handoff changed. Parent supplies the compact gallery header/wrapper.

- One view at a time: Start, Play, Result, Help, Edit event, or Set order. Editing and playing are separate views.
- Routine words shortened: Start, Undo, Check order, Previous, Next, Try again. Help contains instructions, hint, scoring, source/provenance/version detail, preview isolation explanation, and optional set-aside controls.
- Play uses compact horizontal numbered cards on desktop and vertical numbered rows on mobile. Named 44px arrow buttons preserve touch/keyboard access, and drag remains optional. Undo, full-permutation checks, one final score, assisted labeling, and replay remain.
- Result shows one correct event, note, and source at a time with Previous/Next controls; no stacked answer list.
- Editor shows one event at a time with Name / Source / Time steps. Set order is a separate compact list with up/down and drag controls. Play preview validates all events, snapshots content, and opens the separate playable view. Only the first validation problem is shown at a time, with the count remaining.
- Set-aside now lives in Help; missing events can be added from one selector on the play view. All original score/permutation helpers remain unchanged. Validation wording is simpler.

Focused lint command: `node node_modules/eslint/bin/eslint.js frontend/components/design-preview/timeline.tsx` — PASS, exit 0, no output. No new broad test or browser run. The prior targeted logic results below apply to the unchanged scoring/deal helpers; they do not verify the refined UI.

Layout targets: 320×844 and 1440×900. CSS avoids stacked screens, keeps ordinary four-event play compact, and uses 44px controls; 8-event mobile order rows are compact too. Actual fit with the parent's wrapper is **not browser-verified**. Parent should check those viewports, keyboard focus after moving cards, edit field steps/order/preview, Help return flow, single-entry result navigation, and long authored content or enlarged text. Content can expand naturally rather than being clipped.

Contract: design-simulation-v1 / game-contract.ts v1. Immutable original fixture: `timeline-demo-v1`. G00 supplied complete. No commit, shared files, routes, APIs, authorization, publication, or rank writes.

Changed files:
- `frontend/components/design-preview/timeline.tsx`
- `frontend/components/design-preview/timeline.module.css`
- This handoff.

Exports `TimelineSimulation({ editor?: boolean })` and own pure `scoreTimeline` helper. Existing React only. Parent owns importing the named export into the authorized gallery.

Implemented: instructions/start; horizontally connected numbered event cards on desktop, vertical mobile timeline; keyboard/touch Earlier/Later buttons and optional card drag; return-to-bank and replace controls; incomplete submission feedback; undo; a single locked final submission; hint with assisted label; deterministic deal changes on replay; final pairwise score and narrative answer with era markers, explanations, and biblical references. Exact dates are not inferred. Demo status, local-only version, theology review limitation, rank disclaimer, and separate memory self-report are explicit.

Editor: 4–8 manual event forms with ID, title, era, biblical source, explanation, optional date/supporting source, ambiguity flag; canonical up/down and drag controls; add/remove; validation for counts, duplicate/blank IDs, missing content/references, unsupported date labels, ambiguous chronology. Array position is the sole canonical ordering field, avoiding conflicting separate order numbers. Apply snapshots edited content and starts a fresh playable deal with local version. Unapplied draft edits cannot mutate current content/result or original fixture.

Targeted verification (one batch, Node + installed TypeScript transpileModule + assert + VM, exit 0):
- TSX syntax/transpile diagnostics: none. This does not establish semantic typecheck.
- Canonical score 1000; adjacent swap of four 833; complete reversal 0.
- Incomplete, duplicate, and unknown event permutations rejected.
- Editor rejects out-of-range count, duplicate ID, missing reference, ambiguous chronology, unsupported date.
- 60 generated deals across 4–8 events remained valid complete permutations.

Accessibility implemented but not browser-verified: named buttons, native form controls, 44px targets, visible focus, polite status, alert validation, no required drag interaction, reduced-motion overrides, 320px mobile layout. Final result uses a single state snapshot and disables further moves/submission.

Remaining parent verification: consolidated semantic typecheck, lint, build, authorized browser integration; inspect 320px, desktop overflow for 8-event editor previews, keyboard/touch, editor snapshot isolation and scoring in browser. No screenshots or browser/assistive-technology checks were run by this role. Custom author sources/date claims require editorial and theology review before ranked use; manual source text is not externally verified. No backend persistence intended.
