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

## Owner-authorized G01.1 refinement

The owner-authorized short-screen direction supersedes the original stacked layout. This repair changes only Memory TSX, CSS and this handoff.

- Short opening choices lead to separate practice and recall screens. Practice keeps the card, flip action and four ratings together; recall shows one passage question. Routine explanations use plain words.
- Review dates moved to their own paged screen. Recall results show a short total first; answer review shows one passage per page. Source information also shows one passage per page. Longer rules, privacy, scoring and source details live behind Help.
- Editor now shows one passage at a time in five short steps: identification, passage, accepted alternatives, source, placement/permission. The actual playable preview has its own screen. Add/remove controls sit behind a disclosure. Applying the deck keeps all prior validation.
- Exact normalization/matching, immutable starter passages, three-card 667 scoring fixture, all four UTC intervals, sessionStorage behavior, preview privacy and reduced motion remain unchanged. The former seal was removed, so its earlier contrast repair is no longer relevant to the rendered UI.
- Compact responsive sizing targets 320×844 and 1440×900 without fixed-height clipping. Long user-authored content, Help and validation messages grow naturally; there is no concealed overflow used to simulate fit.
- Focused check: `npx eslint frontend/components/design-preview/memory.tsx` — exit 0, no output. No broad tests run. Parent retains consolidated browser, accessibility, type and build QA; this role has not browser-verified fit.

### Focused Help paging follow-up

Help now displays one short topic and paragraph at a time, with Back/Next controls and a topic count. Passage sources remain directly reachable from every Help topic and return to the same topic. Only owned TSX and this handoff changed; mechanics, storage and scoring were untouched. No extra tests run; parent viewport QA remains authoritative.

### G01.2 deeper editor fit repair

Replaced the passage Previous/count/Next row with a labeled Passage select. Editing now has one Back / Step n / Next step pager, and a compact Memory header with Try deck and Help. The separate editor/preview navigation remains available in preview as Edit passages. No control is below 44px high and no overflow is concealed.

Old five editor steps become eight: (1) Reference and translation, (2) Recall question, (3) Complete passage, (4) Other accepted wording, (5) Record the source, (6) Choose where it appears, (7) Check permission, (8) Add or remove passages. Old Name the passage splits into steps 1–2; old Choose where it appears splits into steps 6–7. The Add or remove a passage disclosure becomes step 8 with Add passage / Remove this passage. Save deck & try it remains on Check permission. Try the deck is shortened to Try deck in the editing header. All field labels, normalization preview, deck limits, validation, practice, exact matching, points and sessionStorage behavior are preserved. Gameplay layout is unchanged except wrapping its existing Help button in the header action container.

Focused check: `npx eslint frontend/components/design-preview/memory.tsx` passed (exit 0). Parent owns the consolidated build and viewport/browser evidence; no fit claim is made without that pass. This scoped repair changes only the owned TSX, CSS and handoff.
