# MATCH G01.1 refinement handoff

Contract: design-simulation-v1 / game-contract.ts v1. Owner requested wording/task organization refinements applied without shared edits or a commit.

Changed only:
- frontend/components/design-preview/match.tsx
- frontend/components/design-preview/match.module.css
- this HANDOFF.md

The default screen now has a short welcome and Start matching. Play shows only the two-column pairing board, Connect pair, Hint, Shuffle meanings, a connected-count link, and visible source/answer feedback. Correct matches leave the board; the connected-count link opens their collected-pair review as a separate screen. Help replaces the active surface and holds scoring rules, keyboard instructions, provenance, demo-only rank/memory separation, selection clearing, and editor fixture restore. Copy uses ordinary words such as first try, passage, meaning and preview. Original four-pair fixture, first-correct scoring, wrong-attempt loss of credit, free selection/deselection, hints, deterministic right shuffle, replay and source explanations remain intact.

Editor defaults to Edit pairs and shows one pair at a time. Previous/Next changes pairs; The pair / Its source steps split passage/meaning from reference/explanation/name. Add/remove keeps 4–8 pairs. IDs remain stable and unique; new pairs receive local generated IDs that can be renamed in Its source. Play preview validates the full draft, restarts the real board with that content, and switches away from editing. Invalid preview attempts stay in editing and announce the first actionable validation error; fixing it exposes any next error. Preview is unscored. Draft changes and preview never publish content.

Layout uses natural content height, compact padding and 68px minimum mobile tiles. It does not constrain height, clip content, or use an internal scrolling area. Normal four-pair play and one-pair editing are designed for 320×844 / 1440×900. Long custom text, Help, large text and browser keyboards can extend naturally and remain accessible. Buttons retain 44px minimum targets, 16px game/input text, focus rings, aria-pressed tile state, status announcements and reduced-motion CSS.

Focused verification: `../node_modules/.bin/eslint.cmd components/design-preview/match.tsx` from frontend — PASS (exit 0). Two attempted preparatory Python edits initially used a wrong relative path / default Windows text encoding; neither changed the file. The corrected explicit UTF-8 edit and final focused lint passed. No new browser run or consolidated typecheck/build was performed by this specialist.

Previous G01 targeted actual-function harness passed four-pair fixture, deterministic shuffle membership, 4–8 counts, normalized duplicate ID/right text, required and 280-character bounds, and shared scoring 3/4=750, 4/4=1000, 0/4=0. Scoring/validation functions are retained; current refinement focuses on layout and navigation.

Parent remaining checks: consolidated typecheck/lint/build and browser verification at 320×844 and 1440×900, wrong-first-try→all-completed=750, keyboard selection/deselection, Help/back, connected tray/back, editor pair/field navigation, invalid→valid Play preview and preview replay. Parent owns deployment and protected gallery/cross-tenant checks. No API, auth, shared file or production changes here.

## Focused mobile fit repair

Parent reported 1190px gameplay before shared spacing fixes. Own mobile tiles now use a higher-specificity selector, 8px padding, 56px minimum height, 14px text and a minmax grid text column with normal word boundaries. Selected tile padding accounts for its thicker border. Play heading shortened to Match and starting feedback to Choose a pair. All pairs and actions retained; no mechanics changed. Focused ESLint passed. Actual viewport fit awaits parent rerun with shared spacing fixes; this change does not claim a measured fit.

## Editor and Help fit repair (r3)

Parent measured Source 914px, Preview 904px and Help 1263px at 320px while gameplay passed. Help now shows exactly one selected topic (Playing, Points, About, or Editing). Editor pair navigation is one labelled native dropdown; Pair / Source / Manage are separate tasks. Source shows only reference and explanation; Manage contains stable pair name plus add/remove. All 4–8 validation, source/hint fields and unique-ID editing remain available. Preview removes the edit navigation row and has an Edit header action, preserving the compact play surface. Own fields/navigation use scoped compact spacing and 44px controls; no fixed heights or clipping introduced. Focused ESLint command passed exit 0. Files read/written explicitly as UTF-8. Actual measured Source/Help/Preview fit is pending parent final build/browser QA.

## Final review fit repair

Completed-pair review now shows one selected connection with a labelled native dropdown. Every completed pair retains its meaning, reference, explanation and first-try/practice status. Replay/apply resets the review selection. Board/scoring unchanged. Focused ESLint passes. Files frozen for parent final viewport QA.
