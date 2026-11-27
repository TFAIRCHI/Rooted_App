# G01.2 simplification audit

Source reviewed: `frontend/components/design-preview/simple-gallery.tsx` and matching CSS module; own VISUAL-QA role. Read-only UI review, before routing/browser verification. G01.1 remains the approved reference; this report assesses the owner-directed refinement, not a new approval decision.

## Labels and category split

| G01.1 label or grouping | G01.2 label or grouping | Assessment |
| --- | --- | --- |
| Home with study, verse, six games, growth/family/community panels | Home: Your next study, Read / Listen / Other studies | Clear primary task; removes homepage browsing scroll. |
| Studies / archive / reader | Read: choose one study; Read / Think / Finish pages; Study options for Listen / Verse / Share | Good separation; source remains beside verse. |
| Bible Games with six tabs and full intro | Play: choose one game, then show that game | Plain category label; current game and Other games remain available. |
| My Growth with parallel areas | My page: choose Notes / Prayers / Saved studies / Reading history / Memory practice | Shorter label; category selected before content. |
| Profile & ranks | My name and Scores as separate destinations | Good separation of identity/consent from score viewing. |
| Study helper with explanation panels | Ask / Explore Scripture with selected help type, question then answer | One interaction stage at a time; source accuracy needs repair below. |
| Church admin / workspace sidebar | Manage, then Task selector | Separates Church home / Games / Write studies / Schedule / People / Game settings / Reports / Stats. |
| Homepage builder continuous form + full member preview | Church home: Welcome / Style / Sections / Preview | Strong candidate for mobile fit. |
| Study Co-Writer package panels | Write studies: create drafts, then Text / Source / Review for one item | Moves supporting source and review to purposeful steps. |
| Publishing calendar | Schedule | Understandable action label. |
| Members & permissions | People | Concise; heading clarifies Contributor permissions. |
| Leaderboards & moderation | Scores and Manage → Reports | Separates member viewing from admin action. |
| Analytics | Stats | Familiar shorter label. |
| Persistent gallery review toolbar and explanatory banners | Review tools dialog; Help beside section title | Reduces visual load; critical audience/consent cannot be Help-only. |

Game labels remain the six existing names. Only the wrapper source was audited; game-agent refinements were not re-read.

## Preserved visible essentials

The name screen keeps the intended visible name, church-member audience, consent checkbox, guest membership restriction, Save and join and Leave scores controls. Community composition keeps Who can see it?, audience consent, private pastor recipient and restricted-group denial visible. Posted content shows audience/status. Reader verse/source remains visible, and study samples remain identified. Schedule shows timezone and notifications off. Reports require a reason and do not reveal real identity. These should remain visible during layout repairs.

## Source findings for parent

1. HIGH — **Source mismatch in Ask.** Every answer renders the same `Source: Psalm 119:105` button. Related verses actually discusses Psalm119:11; Weekly summary cites three passages; The sermon explicitly says no sermon source. A visible but unrelated source undermines the source-first interaction. Show matching source references or explicit missing-source status, and navigate to the matching verse.
2. HIGH — **Session wording conflicts with unmount behavior.** Personal notes/prayers, reading state/completion, community posts and Manage drafts live in child component state while navigation conditionally unmounts those children. Moving from My page to Read and back therefore discards the entries described as staying in the preview session. Moving Write studies to another destination loses drafts/schedule. Keep session data above area switching or state the actual lifetime; preserving the expected task flow is preferred. Browser reproduction pending.
3. MEDIUM — **Unbounded display length defeats short screens.** Personal accepts4000 characters and renders the entire note; Community accepts2000 and renders the entire post. These need content pages or an explicit reading mode. Writer textarea can remain independently scrollable for editing; avoid clipping the displayed message. Six game choices also form three illustrated rows at mobile width, likely requiring paging at short viewport heights; actual measurement pending.
4. MEDIUM — **Dialog accessible names.** Help, Review tools and Leave game dialogs have visible h2 elements but no `aria-labelledby` or `aria-label`. Native dialog modality/focus behavior is useful; wire each heading as its dialog’s accessible name. Add a main landmark/skip target to support returning past the repeated header.
5. LOW — **Review tools target below44px.** `.reviewBar button` explicitly overrides minimum height to36px, repeating the earlier tooling touch-target issue. All other wrapper buttons default to44px.
6. MEDIUM — **Critical privacy context is partly Help-only.** My page says preview-session scope only inside Help or transient save feedback; its empty/editor screens should keep a brief Only you / Preview session cue visible. Ask privacy and scripted-answer explanation are Help-only before an answer; Sample answer appears afterward. Preserve a compact visible sample/private cue without restoring long explanatory panels.
7. LOW — **Remaining technical/internal language.** Review-tool alternate church says “Synthetic alternate church”; Help uses tenant, suppressed, analytics feed, production definition and retention. These are supporting copy, but “Sample church,” “hidden to protect small groups,” and plain descriptions are easier. Visible church color help says “White text contrast” and a ratio; consider “Text is readable / Choose a darker color” with the ratio in Help. Broken word spacing appears in several strings (`up to1,000`, `and6,000`, `of24`, `than5`); fix as plain copy.
8. MEDIUM — **Input-to-display fit needs measurement.** Church name120 characters and welcome180 can expand header/home. Long title/date/select labels may wrap in320px; native select layouts and narrow score table require a real viewport check. Help pages chunk by55 words, which is sensible but does not guarantee fit with large system text or short landscape height. Do not use overflow hiding as proof of fit.

## Not yet verified

No new browser/screenshots were available for the unrouted wrapper during this pass. No actual fit, keyboard-dialog behavior, contrast or game-state conclusions are claimed. Parent will expose localhost3312 for the requested focused viewport pass. Proposed checks:320×844,390×844,1440×900; Home, study read/listen, name consent, member Community compose, Ask related/missing-source answer, Manage steps, game chooser and one long-text display; verify viewport height, horizontal overflow, named Help dialog and Escape/focus return.

Files authored: this report only. No UI source changed. No owner approval requested or inferred.
