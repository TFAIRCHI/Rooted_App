# MATCH G01 handoff

Contract: design-simulation-v1 / game-contract.ts v1. No commit; parent integrates shared worktree.

Changed files:
- frontend/components/design-preview/match.tsx
- frontend/components/design-preview/match.module.css
- this HANDOFF.md

Implements instructions/start; four immutable supplied fixture pairs; independent deterministic right-column rotation; passage/meaning selection and deselection; explicit commit; invalid selection feedback; wrong attempts that preserve board items and forfeit only that passage's first-attempt credit; correct removal into a reference/explanation tray; hint explanation; clear selection; completion; normalized demonstration score; practice replay with clean state. Distinct two-column board, center connection indicator and collected-pair tray. No drag requirement. Native buttons support touch and Tab/Space/Enter; selected states use aria-pressed; feedback uses polite atomic status; visible focus, reduced-motion rules, 44px controls, compact 320px layout.

editor=true provides five typed fields per pair (stable ID, passage, meaning, reference, explanation), add/remove 4–8 pairs, required/max-length validation, case/whitespace-normalized duplicate ID and left/right text validation, fixture restore, and Apply & play preview using the edited draft. Applying resets every gameplay state and recalculates independent right order. Editor completion explicitly has no score. Semantic ambiguity beyond duplicate text requires reviewer judgment. AI generation/church approval are explicitly future workflows; no invented provider integration.

Verification: one focused Node/TypeScript harness batch using actual extracted validation/shuffle functions, actual shared normalization, and TSX transpilation. Final result PASS: fixture has four valid pairs; shuffle preserves unique membership and changes order deterministically; rejects fewer than four/more than eight pairs, duplicate right text, normalized duplicate IDs, missing explanation and overlength fields; shared 3/4=750, 4/4=1000, 0/4=0. Initial harness surfaced a missing array bracket in editor JSX (fixed). Subsequent harness needed export stripping for VM execution; final run passed. No persistent test fixture files added.

Interaction scoring reviewed: attempts increment only on Connect with both selections; firstCorrect adds only when previous attempts=0 and IDs match; corrections complete without restoring credit; replay clears attempts/firstCorrect/matched. Selecting/deselecting/shuffling/hints do not commit. React user events serialize render state; completed tiles are removed from selectable columns.

Parent remaining checks: consolidated typecheck/lint/build; browser flow for wrong first pair then four completions=750, keyboard and 320px appearance, repeated inputs, editor invalid→valid→apply/replay, protected gallery and cross-tenant denial. These browser and auth checks are NOT RUN here. This client demo makes no tenant/auth assertion and performs no API/provider/storage/publication/rank writes. Provenance, proposed palette, demo-only rank and memory self-report separation are visible. Owner design approval remains outstanding.
