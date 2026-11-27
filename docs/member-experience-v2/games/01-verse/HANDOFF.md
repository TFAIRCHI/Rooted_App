# G01 VERSE handoff — design simulation v1

Status: implemented isolated reviewable browser prototype. Contract: `design-simulation-v1` / `game-contract.ts` v1. No commit, shared-file edits, external calls, or production changes.

## Changed files
- `frontend/components/design-preview/verse.tsx` — named `VerseSimulation({ editor?: boolean })` export.
- `frontend/components/design-preview/verse.module.css` — owned responsive Scripture canvas, editor and states.
- This handoff.

## Delivered interactions
Editorial parchment reading surface with Scripture inline blanks, focused blank state, distinct word chips, typing (case-insensitive), clear selected answer before submission, hint, reveal, validation message for incomplete submission, correct/wrong feedback with full canonical text and reference, sequential passage advance, completion and replay. Pause/resume preserves current in-mount answers and hints. All inputs are native keyboard/touch controls with visible focus and live feedback. CSS handles 320px, wrapped word bank, large type, and reduced motion.

Immutable fixture v1 contains Psalm 119:105 and Psalm 23:1, KJV, four total blanks. Psalm 119:105 exactly retains supplied lamp/light and shield/rock fixture. Banks use distinct position IDs, allowing repeated canonical words. A play run uses a deep-copied content snapshot; editor changes do not mutate a current run until Apply.

Manual editor provides translation and passage selectors; canonical text words toggle selected blank positions; per-position hints and accepted spellings; distractor editing; difficulty (Reflective bank or Challenging typed recall); simulated pilot publication gate. Apply validates and restarts actual playable preview. Validation covers 2–4 passages / 4–12 blanks, empty banks, index bounds, overlapping positions, duplicate options, ambiguous alternatives and translation mismatch. Fixed source passages cannot be arbitrarily rewritten, preventing invented verse text. Only two supplied KJV passages are available; ESV explicitly demonstrates translation rejection.

Demo scoring: first submitted correct unhinted blank = 1; hint/reveal/first wrong = 0. Uses shared `normalizedScore`. Practice retries cannot earn new first-answer credit; practice and editor completion omit numeric rank scores. UI explains no live rank writes and separation from memory self-report. No publication or API occurs.

## Verification / evidence
- One targeted Node batch transpiled TSX and evaluated owned validator + shared scoring: PASS canonical fixture, case normalization, translation/index/overlap/duplicate/count rejections, score fixtures 0/4 = 0, 2/4 = 500, 4/4 = 1000.
- `npx eslint components/design-preview/verse.tsx` from frontend: PASS (no output), before final small difficulty rendering addition.
- First harness attempt could not access TypeScript compiler API because frontend TypeScript resolves to a version-only package; repaired harness to load root `../node_modules/typescript` and batch passed.
- A difficulty edit command first used an incorrect cwd-relative path and performed no changes; corrected the own-file path successfully.
- Full typecheck, consolidated build and browser interactions: NOT RUN here; parent owns consolidated integration/browser batch per task budget. Final difficulty rendering addition should be included in that batch.

## Limits / remaining review
- In-mount pause/resume only; refreshing/remounting starts over. Browser persistence, server score enforcement, authorization and publication are intentionally outside this isolated simulation.
- Fixed two-passage fixture; count validator supports the contract range but editor cannot add unrelated source passages. Translation picker has one supported source and explicit unavailable option for rejection state.
- Responsive/accessibility behavior implemented but not independently browser-audited. Parent should exercise 320px, keyboard progression, all-wrong / all-correct / hinted score runs, typed case variations, edit + Apply and practice retry.
- Proposed palette/type and directional visual treatment are demo only, not owner-approved church branding. No church assets or identities invented.
- No unresolved shared-contract changes or individual commit required.
