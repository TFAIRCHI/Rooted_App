# MEMORY G01 handoff — contract v1

Implemented isolated demo export `MemorySimulation({ editor?: boolean })` in `frontend/components/design-preview/memory.tsx` with owned `memory.module.css`. No shared files, APIs, production routes or commits changed by this role.

## Delivered

- Tactile keyboard/touch flip deck with instructions, front reference/back full passage, all four private self-ratings, due review list and direct review controls. Again = 10 minutes, Hard = 1 day, Good = 3 days, Easy = 7 days. UTC reviewed/due dates and rating persist in tab sessionStorage on each review; reload restores valid review entries. Dates render locally; unavailable storage produces feedback. No rank event.
- Separate whole-passage typed recall with three distinct immutable starter KJV passages (Psalm 119:11, Psalm 23:1, John 11:35), empty-answer validation, one answer per card, no intermediate answer reveal, final exact-match feedback, sources and replay. Paste/assistive input allowed; no closed-book enforcement claimed. Shared half-up normalized score; 2/3 = 667.
- Exact NFKC Unicode, English lower-case, punctuation/symbol-to-space, whitespace normalization; word sequence must otherwise match canonical text or explicit complete accepted variants. Missing, changed and reordered words fail. Normalization behavior disclosed in editor.
- Field-based manual editor for references, prompts, source passages, translation, provenance, explicit variants, practice deck and assessment subset. Add/remove passages (up to eight), enforce 3–5 distinct assessment references/texts and at least one practice entry, required fields, nonempty normalized content and editorial rights attestation. Apply restarts the actual interactive deck/assessment with edited content. Policy v1 displayed as fixed. Preview review state is in memory only; scores never persist.
- Visible focus, native buttons and labeled textareas, live feedback, fluid small-screen layout and reduced-motion CSS; demo/proposed design and provenance boundaries explicit.

## Evidence / checks

One targeted Node + installed TypeScript transpile/VM batch executed successfully (exit 0). It exercised the implemented normalizer, matcher, intervals, fixture and shared score: Unicode compatibility/case/punctuation/whitespace acceptance, missing/changed/reordered word rejection, explicit variant acceptance, 2/3 = 667, UTC due calculations for all four intervals, three assessment fixtures. TS transpile diagnostics: zero. No separate test files created.

Parent owns consolidated full typecheck, lint, build and browser pass. These have **not** been run by this role. Browser interactions, actual reload/session persistence, keyboard use, responsive 320px rendering and reduced-motion rendering are implemented but **not browser-verified** by this role.

## Limits / remaining work

- Offline demo deliberately uses device time, not a server review timestamp. Production server timestamps, identity, syncing, publication, ranking and My Growth integration are excluded.
- sessionStorage is scoped to this tab session, not durable cross-device storage. Editor content and review state are intentionally unsaved.
- Licensing is editor attestation with recorded provenance, not automated verification. Default KJV public-domain statement is limited to the United States; other jurisdictions may differ.
- Manual variants are trusted editorial declarations; no LLM or fuzzy judgment. Punctuation becomes token separators, as shown in the editor normalization preview.
- Gallery integration imports the named export using design-simulation-v1 / game-contract.ts v1. No individual commit requested or created.

## Focused contrast repair

Parent axe audit reported insufficient contrast on the seal numeral. Added an explicit scoped foreground #4f614f for .memory .seal small against header background #e9eee7. Only owned CSS and this handoff changed for the repair. No broad tests run; parent reruns the consolidated axe batch.
