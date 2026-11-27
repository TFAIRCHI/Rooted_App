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

## Owner-authorized compact refinement (G01.1)

Updated only own TSX/CSS and handoff. Removed the always-visible sidebar and lengthy supporting copy. Collapsed Help now holds play instructions, deterministic score explanation, full provenance, browser-only limits and memory self-report separation. Source remains visible on the game card. Start, play, feedback, pause and completion each show only their current task; feedback renders the complete correct Scripture once, with visual/text correctness cues. Typing is an optional disclosure in bank mode and open in challenging mode.

Editor now shows one step at a time: Passage (canonical word selection), Options, Preview. Options has Word bank / Hints / Pilot categories; hints edits one blank at a time. Apply validates then opens the real playable preview. No score, canonical content, hint tracking, first-answer behavior or fixture version changes. No content clipping or fixed viewport-height containers; zoom, long content, validation and intentionally expanded Help can reflow naturally.

Verification for this revision: targeted owned ESLint PASS; Node TSX transpilation / canonical fixture / case matching / translation + position rejection / shared 2-of-4=500 checks PASS. A first attempt to prepare the rewrite hit Python's Windows default text encoding before any write; the successful update used explicit PowerShell text handling. Parent owns browser verification at normal 320x844 and 1440x900, full typecheck/build and consolidated integration. Compact dimensions are implemented, not independently browser-measured by this agent.

## G01.2 targeted editor fit repair

Old Passage screen combined passage, translation and all canonical word toggles. It now has separate Passage and Blanks steps: Passage selects the supplied source and translation; Blanks pages through six canonical words at a time. Options and Preview remain reachable in the four-step navigation. Previous/Next word-page buttons preserve position IDs and selected blanks. Changing the passage resets its word page. All controls retain 44px minimum height, with natural wrapping and no clipping. Gameplay, fixture, scoring, validation and preview snapshot mechanics are unchanged.

Verification: owned `npx eslint components/design-preview/verse.tsx` PASS after final changes. Parent owns combined browser fit verification with its shared admin chrome reduction; no browser fit measurement, build or server lifecycle action performed here. One initial follow-up edit used the frontend cwd with a root-relative file path and made no changes; corrected immediately before the passing lint.

Source hashes (SHA-256):

- `frontend/components/design-preview/verse.tsx`: `22657a286e624cf0189745bec41c483674069f0af473fbb48999bd011bd3a0ff`

- `frontend/components/design-preview/verse.module.css`: `10b33c104d21da1ba06671a9824cb0b46dbaa6e60067b104d8b3714d640bd0c5`


### Named Options fit repair

Independent parent QA reports Passage and Blanks fit all three default viewports, but Options still exceeded the viewport. Final targeted repair replaces the four editor task buttons with one native Editor task selector, and the category buttons with one Option category selector. Word bank now contains only Passage and Extra word choices; Difficulty has its own category, preserving Reflective/Challenging behavior. “Distractors (comma separated)” becomes “Extra word choices” with “Separate words with commas” as its input placeholder. Hints and Pilot remain reachable with their existing controls and mechanics. Selectors retain 44px minimum height. No fixed-height clipping added.

Final owned ESLint PASS. Parent owns final fit evidence; no build/server actions taken. Updated SHA-256 hashes:
- `frontend/components/design-preview/verse.tsx`: `4bee8452013205312b9485ba45555c472613b0dc2eaf0ca2b050cb63d13f1f81`
- `frontend/components/design-preview/verse.module.css`: `75b3da5c05730ee7fe462e679afaad2007a1af1eeff537eac8ff39c1b6150055`


### Expanded Help fit closure

Replaced the inline expanding Help text with a native modal dialog showing one selected topic: How to play, Scoring, Source, Keeping your place, and Editor (editor only). All previous content is retained across topics. Native modal close/Escape returns focus to the invoking Help button. Short topic content reflows without clipping. Help no longer adds height to the game/editor screen. No gameplay logic changed. Final owned ESLint PASS; parent owns final fit measurement. Frozen source hashes (SHA-256):
- `frontend/components/design-preview/verse.tsx`: `7f2410af8d8f7fe0cf1362fbd3564be0c4877486958023b7b4a4f9b7abe0f791`
- `frontend/components/design-preview/verse.module.css`: `3dbea9a26a004c8d109e571d4db487bdb1ecb3841357c8500305370f249521da`


### Final named Hints state fit repair

Parent artifact audit found only Options → Hints at 860px on 320px viewport. Split its two editable fields into Hints and Other spellings categories. Each retains the existing Blank selector and one input; all draft keys, validation, accepted-answer matching and mechanics are unchanged. Other spellings uses a comma-separation placeholder. Parent rechecks the two affected states after build. Owned ESLint PASS. Final source hashes:
- `frontend/components/design-preview/verse.tsx`: `becffe223cdd399c425c8521e387fdd17e3486928b565147ce2ad0a19194e4e1`
- `frontend/components/design-preview/verse.module.css`: `3e32b4d5dc8a1851e794e1904df41a38207f645fa512cb31b7d0dae0652ed8a9`
