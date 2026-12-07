# G01.2 focused visual and viewport QA

Independent actual-browser pass against routed localhost3312 protected gallery, 2026-11-26. Local synthetic gate cookie only; installed Chrome, reduced motion, default browser text size. Owner-directed refinement of approved G01.1; no new owner approval inferred. No UI edits.

Command: `node docs/member-experience-v2/gates/G01/simplification-visual-qa.mjs` — exit0, zero browser page errors. Navigation used accessible `Go to` combobox and `Management task` combobox. Each game was opened from the hub and its Start action activated (Memory → Practice). Every return to hub used Other games → named Leave this game? dialog → Leave game.

## Result: routine page fit is not yet satisfied

Exact `document.documentElement.scrollHeight` in CSS pixels; all widths matched innerWidth, with no document horizontal overflow. Default text, default tenant, first gameplay state. Fit means height <= viewport height. No overflow hiding or enlarged-text exception counted as a normal-fit pass.

| State | 1440×900 | 390×844 | 320×844 |
| --- | ---: | ---: | ---: |
| Home | 900 | 844 | 844 |
| Read archive | 900 | 844 | 844 |
| Games hub | 900 | 844 | 844 |
| Complete the Verse gameplay | 947 | 926 | 976 |
| Bible Knowledge gameplay | 1121 | 1088 | 1106 |
| Scripture Match gameplay | 947 | 959 | 1190 |
| Biblical Timeline gameplay | 900 | 844 | 844 |
| Word Search gameplay | 970 | 958 | 900 |
| Memory practice front | 904 | 844 | 874 |
| Manage: Church home, Welcome step | 900 | 958 | 980 |
| Manage: Games, default Verse editor | 1126 | 1352 | 1465 |
| Manage: Write studies, initial choices | 900 | 864 | 885 |
| Manage: Schedule, no drafts | 900 | 1024 | 1126 |
| Manage: People | 900 | 844 | 844 |
| Manage: Game settings | 900 | 894 | 915 |
| Manage: Reports | 900 | 856 | 929 |
| Manage: Stats | 900 | 1004 | 1050 |

## Visual inspection

Used `view_image` on own PNG captures in `evidence/`:

- `simplification-qa-320-Home.png`: primary Read/Listen/Other studies choices are clear and fit. Category separation works visually.
- `simplification-qa-320-Games-hub.png`: six recognizable illustrated game tiles fit without clipping at320×844.
- `simplification-qa-320-Biblical-Timeline-gameplay.png`: compact sequence and arrow controls fit, including Check order and footer.
- `simplification-qa-320-Bible-Knowledge-gameplay.png`: four answer boxes each put the radio above text with large vertical spacing. Check answer lies below the844px fold. Desktop/390 captures were additionally generated at parent request: `simplification-qa-1440-Bible-Knowledge-gameplay.png` and `simplification-qa-390-Bible-Knowledge-gameplay.png`.
- `simplification-qa-320-Scripture-Match-gameplay.png`: narrow meaning tiles wrap words heavily; “guidance” splits mid-word. Connect pair and hint/shuffle are below the fold. First play state totals1190px.
- `simplification-qa-320-Complete-the-Verse-gameplay.png`: lower action group and source are below the fold; totals976px.
- `simplification-qa-320-Word-Search-gameplay.png`: full grid fits horizontally, but word selector/hint/status/footer extend to900px. Coordinates label wraps into two lines. Grid cells are small; explicit coordinate alternative remains visible in the mode controls.
- `simplification-qa-320-Memory-Cards-gameplay.png`: practice rating buttons protrude past the card’s right padding though the page itself does not overflow horizontally; footer extends to874px. The front card is large enough that its lower ratings consume nearly the remaining screen.
- `simplification-qa-320-Manage-Church-home.png`: Task and Preview role controls plus their vertical gaps consume much of the viewport before Welcome fields. Next appears below fold;980px total.
- `simplification-qa-320-Manage-Games.png`: repeated management selectors, game selector and editor navigation accumulate before passage editing;1465px total. This needs a task-focused editor entry state, not simply hidden overflow.
- `simplification-qa-320-Manage-Schedule.png` and `simplification-qa-320-Manage-Stats.png`: same repeated selector height/gaps contribute to1126px and1050px totals. Schedule keeps timezone and notifications-off visible; preserve those cues when reducing height.

The remaining320px Manage/game screenshots share the same `simplification-qa-320-` filename prefix and exact state names used by the script.

## Accessible UI snapshot observations

The live wrapper exposes combobox Go to; Review tools exposes a named dialog and Church, Screen width, Member preview and Screen state comboboxes plus Done. Memory intro exposes named region Memory cards demo, Help, “Practice Turn a card. Choose how it felt.”, “Try recall Write 3 whole passages.” and Review dates controls. The leave-game dialog is accessible by name and its explicit leave action worked throughout the batch. These are concrete snapshot/interaction checks, not a full accessibility audit.

## Limits and next step

Parent has the exact overflow table and screenshots and is investigating shared/global layout spacing before requesting a targeted remeasure. Do not repeat this as a blanket pass after a patch. Long-note persistence, source dialogs, consent/audience flows, full game completion/editor validation, enlarged-text/zoom, screen reader and hardware touch were not tested in this focused batch. No claim is made that default-size fit guarantees enlarged-text fit. No current UI was changed by this reviewer.

Files authored: this report, `simplification-visual-qa.mjs`, own `evidence/simplification-qa-*.png` captures. Prior audit findings are not automatically resolved by this viewport pass.

## Focused repair recheck r2

Rerun after parent common spacing/task-chooser repairs and specialists’ fit changes, against rebuilt localhost3312. Updated `simplification-visual-qa.mjs` uses Church tools chooser buttons and returns via Church tools between tasks. Exit0; zero page errors; every tested document width equals viewport width. Original G01.1 and first-pass evidence preserved; new captures use `simplification-qa-r2-` prefix.

This table supersedes initial fit failures for the rechecked defaults only:

| Rechecked state | 1440×900 height | 390×844 height | 320×844 height |
| --- | ---: | ---: | ---: |
| Complete the Verse first gameplay | 900 | 844 | 844 |
| Bible Knowledge first gameplay | 900 | 844 | 844 |
| Scripture Match first gameplay | 900 | 844 | 844 |
| Word Search first gameplay | 900 | 844 | 844 |
| Memory practice front | 900 | Not rerun: previously fit | 844 |
| Manage chooser | 900 | 844 | 844 |
| Manage Games: default Verse editor | **945** | **1042** | **1109** |
| Manage Church home: Welcome | Not rerun: previously fit | 844 | 844 |
| Manage Write studies: initial | Not rerun: previously fit | 844 | 844 |
| Manage Schedule: no drafts | Not rerun: previously fit | 844 | 844 |
| Manage Game settings | Not rerun: previously fit | 844 | 844 |
| Manage Reports | Not rerun: previously fit | 844 | 844 |
| Manage Stats | Not rerun: previously fit | 844 | 844 |

Remaining actionable failure: **Manage → Games → Complete the Verse → Passage editor still requires routine scrolling**, exceeding the viewport by45px desktop,198px at390px, and265px at320px. In `evidence/simplification-qa-r2-320-Manage-Games.png`, task-back/help row, Games heading, Game dropdown, editor heading and editor step tabs precede Passage/Translation selectors and a14-word selection grid. “Next: options” is below the fold. Reduce repeated wrapper/editor headings or split the passage selection and blank-word selection into distinct editor steps; preserve44px controls and readable words. Do not hide the lower action to achieve a height metric.

Independent `view_image` inspection of `simplification-qa-r2-320-Manage-chooser.png`, `-Bible-Knowledge-gameplay.png`, `-Scripture-Match-gameplay.png`, `-Memory-Cards-gameplay.png`, and `-Manage-Games.png` confirms the repaired layouts. Knowledge radio and text are now on one row; Match meanings no longer split guidance midword; Memory ratings remain within the card. Church tools chooser is clear and fits. Only the default front/first game states were rechecked; this does not establish fit for answer feedback, reveal, results or every editor.

Enlarged text remains not run. Normal-size fit results above are not a substitute for accessible reflow and unclipped larger text. No UI changes or owner approval claim.

## Final focused editor pass r3 — unresolved states

Parent identified the current local production build as the final second focused fit repair: compact Church tools/Game selector row, Verse Passage/Blanks/Options/Preview split, repaired Word Search encoding. Browser command remains `node docs/member-experience-v2/gates/G01/simplification-visual-qa.mjs`; updated to inspect six editors’ default and major steps at1440×900,390×844,320×844. Exit0, zero page errors and no document horizontal overflow. Evidence uses `simplification-qa-r3-` prefix. No source writes or further broad reruns. Gameplay fit from r2 is cached rather than reasserted.

Version anchor: working-tree G01.2 r3 on HEAD `04aa5e65e69ab8ef533c9c905a1a34ff21c94ac0` (dirty source; HEAD alone is not the tested build manifest). Post-batch SHA256: simple-gallery.tsx `66B64F8DC1CCE59272943FF844ABC36A404FD6A5D5376FBC60B8124748A7F773`; simple-gallery.module.css `C7F91830685339FA1FEC834F365847EF44016D4E48A1BE6379B9276A31D2C441`. Parent retains the complete build/source manifest.

**Routine-scroll acceptance remains unmet.** Exact failing page heights below. “Fit” means height equals the viewport height (900 desktop;844 mobile). These are normal browser text-size states, not accessibility fallbacks.

| Editor/state | 1440×900 | 390×844 | 320×844 |
| --- | ---: | ---: | ---: |
| Verse Options, Word bank tab | 902 | 876 | 932 |
| Knowledge Question/default | 942 | 1022 | 1040 |
| Knowledge Answers | 950 | 978 | 995 |
| Knowledge Source & review | 913 | 944 | 962 |
| Knowledge Play preview step | 1014 | 1067 | 1085 |
| Match Its source | 947 | 914 | 914 |
| Match Play preview | 904 | 886 | 904 |
| Match Help page | Fit | 1099 | 1263 |
| Timeline Time | Fit | 855 | 855 |
| Word Search Puzzle/default | Fit | 861 | 861 |
| Word Search Help page | Fit | 855 | 961 |
| Memory step1/default | 974 | 940 | 967 |
| Memory step2 | Fit | 845 | 871 |
| Memory step3 | 949 | 935 | 962 |
| Memory step4 | Fit | Fit | 851 |
| Memory step5 | 915 | 881 | 908 |

Major editor states which fit at all three viewports: Verse Passage, paged Blanks and Preview; Match The pair/default; Timeline Name/default, Source, Set order and Play preview; Word Search Word and Source; Memory deck intro. Help pages reached through Timeline and Memory also fit. Verse/Knowledge Help was not reached by the script’s button-only Help locator; no pass is claimed for those states. Nested option tabs, every edited record and every editor validation error were not measured.

Actionable visual findings, independently confirmed with `view_image`:

- `simplification-qa-r3-320-Complete-the-Verse-Options.png`: Passage selector, distractors, difficulty, explanation and Apply/Back still stack to932px. Four editor step labels split midword (“Passa/ge”, “Blank/s”, “Optio/ns”, “Previ/ew”). Use shorter labels or a step selector; split remaining options without reducing input targets.
- `simplification-qa-r3-320-Bible-Knowledge-default.png`: question selector, question textarea, category/difficulty, optional sermon tag, reorder/remove/add and Next remain on one tall screen. This needs another purposeful task split or supporting controls moved to Info;1040px default and1085px preview exceed viewport substantially.
- `simplification-qa-r3-320-Scripture-Match-Help.png`: Help is a full unpaginated explanation page,1263px tall. Split instructions, scoring and source/about into short pages. Its source step and editor preview also overflow as table records.
- `simplification-qa-r3-320-Memory-Cards-default.png`: repeated editor heading/passage navigation plus reference, translation and recall question create967px. Help itself wraps “Hel/p”. Make the editor’s primary step the page heading and separate metadata fields as needed; keep Help label intact.
- `simplification-qa-r3-320-Word-Search-Help.png`: unpaginated Help/source prose totals961px. Puzzle default also needs17px reduced height at mobile. No mojibake was visible in this inspected Help/result text.
- `simplification-qa-r3-320-Biblical-Timeline-Time.png`: optional date controls plus uncertainty checkbox/add/remove/set-order/play total855px. The uncertainty checkbox is visibly above its text rather than aligned; keep the label and target together while resolving the11px overflow.

## Additional requested320px checks

These were actual independent interactions after the editor batch, before parent instructed stop. No repeat after subsequent edits.

- My name: visitor Save and join disabled; switching Review tools → Member preview → Eligible member still leaves it disabled until visible consent is checked. Checking consent enables Save and join; saving announces success. Audience text and consent remain visible. Visitor name screen measures856px (12px overflow); enrolled name screen844px. PNGs: `simplification-qa-r3-320-Name-visitor.png`, `-Name-enrolled.png`.
- Scores after enrollment:844px, no horizontal overflow; own Quiet Willow row remains visible. `simplification-qa-r3-320-Scores-enrolled.png` shows table headers split midword (“Plac/e”, “Point/s”); use an appropriate nonbreaking/minimum heading width without suppressing content.
- Word Search early Finish result:844px; explicit0/1000,0 unhinted finds, demo/no-live-rank and replay are visible. `simplification-qa-r3-320-Word-Search-result.png`.
- Timeline default order submission result:844px;500/1000 demo result, one-event-at-a-time explanation/source and retry are visible. `simplification-qa-r3-320-Biblical-Timeline-result.png`.
- Knowledge five skips reached last-question feedback,844px. The final button was named Results; the exploratory helper expected See results, so final result screen was **not reached**. The misleadingly named `simplification-qa-r3-320-Bible-Knowledge-result.png` contains last-question feedback, not final results. No final-results pass is claimed.

All additional interactions had zero page errors. Other results, enlarged-text reflow, full accessibility, all source dialogs and full saved-data behavior remain not run. Stop after this second focused repair as directed; parent will issue a separate scoped revision for unresolved editors/Help. None of the unresolved states above is marked approved or complete.

## Scoped EDITOR-FIT-TASK-r2 exact-artifact check (r4 evidence)

Read `refinement/EDITOR-FIT-TASK-r2.md`. One final focused all-editor/Help batch ran on parent-identified Docker artifact `rooted-frontend:v2-g01-simple-20261127-1`, imageID `sha256:65eb19019a5edb3ace8dbfb5686c9f11a401b9d49b82a18898b1e45a94648cf6`. Source remained dirty04aa5e65 pending parent manifest freeze; artifact identity, not HEAD, anchors this result. Parent separately owns scores, edited-preview behavior, axe, source/privacy/persistence, deployment and production identity verification.

Command: `node docs/member-experience-v2/gates/G01/simplification-visual-qa.mjs` — exit0, zero page errors. Normal browser text size at1440×900,390×844,320×844. No gameplay repeat. Script measured219 editor/Help states: six defaults; Verse four tasks and four option categories plus five Help topics; Knowledge eight tasks plus four Help pages; Match Pair/Source/Manage/Play preview and four Help topics; Timeline Name/Source/Time/Set order/Play preview and four Help topics; Word Search three editor steps plus four Help topics; Memory eight steps, deck intro and ten Help pages. The Knowledge preview state intentionally shows its remaining review issue rather than pretending an unreviewed question is playable.

**Two unresolved normal-fit failures remain, both at320×844:**

| State | Actual page height | Excess | Evidence |
| --- | ---: | ---: | --- |
| Verse → Options → Hints | 860px | 16px | `evidence/simplification-qa-r4-320-Verse-Options-hints.png` |
| Timeline → Help → About this demo | 908px | 64px | `evidence/simplification-qa-r4-320-Timeline-Help-About-this-demo.png` |

All other measured default/task/Help states fit their viewport height:900 desktop,844 mobile. There were no failure captures at1440 or390. Native Verse Help topics fit inside their dialog with clientHeight equal to scrollHeight, and the live accessibility snapshot names the dialog Help through its heading association. No horizontal overflow was observed in inspected captures. PNG header checks confirm the selected320px captures are320×844 except exactly the two failures above (320×860 and320×908).

Independent `view_image` inspection confirms both failures and representative repaired states: Verse Passage and Options Word bank, Knowledge preview issue, Match Source, Memory step1, Word Search How to play, Timeline Time. These images retain visible controls/content rather than hiding overflow. Timeline Time now fits; previous long Match/Word Search Help and all Memory/Knowledge editor task screens measured fit in this batch.

Actionable remaining work: Verse Hints should shorten repeated task headings/spacing or split hint and accepted-spelling inputs into separate screens while keeping ordinary controls44px. Timeline About this demo should split source explanation and editor/version explanation into short topics/pages; the existing full paragraph requires64px page scroll. Do not resolve either by clipping the footer/content or shrinking text/targets. Knowledge’s320px Help button still wraps “Hel/p” in `simplification-qa-r4-320-Knowledge-preview.png`; fit passes but the short control label should remain intact.

This is the final focused pass for this scoped artifact. No further repair loop or broad rerun was performed. Previously recorded r3 source failures are superseded only for the explicit states measured above. Root My name/Scores, final results, enlarged-text reflow and subsequent color-only changes were not independently retested in this r4 batch; parent owns their checks. Parent reports a separate Verse source-text contrast repair is queued; these measurements do not claim that later artifact was already verified. No owner approval inferred and no app source edited.
