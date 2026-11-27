# TIMELINE G01 handoff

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
