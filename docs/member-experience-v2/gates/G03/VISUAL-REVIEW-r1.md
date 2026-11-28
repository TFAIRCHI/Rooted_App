# G03 independent visual review r1

Status: INITIAL IMAGE REVIEW COMPLETE; INTERACTION ACCEPTANCE PENDING. This is independent reviewer evidence, not owner approval, deployment approval, or pilot activation. Contract: homepage-v1. No source, cloud, publication, database, or session mutation performed.

## Prioritized findings

1. **VQ-01 — blocking categorical builder usability.** `evidence/builder-mobile-preview.png` is a 1280×720 desktop workspace capture, with Mobile selected as the embedded preview width. The seven Homepage tasks occupy seven full-width rows, approximately 380px, pushing the actual preview outside the captured viewport. This conflicts with the approved short categorical task treatment and prevents this image from establishing embedded mobile preview fidelity. `frontend/components/member-homepage-builder.tsx:165` renders a `nav` with the module `tabs` class. `frontend/app/rooted-workspace.css:12` sets `.rooted-workspace nav{display:grid;gap:10px}`, specificity (0,1,1), overriding module `.tabs{display:flex;...}`, specificity (0,1,0). Recommended owner repair: scope the existing module rule as `.builder .tabs` (0,2,0), retaining responsive wrapping. Verify actual computed style, the seven task buttons, and panel visibility in the real candidate. Repair count at observation: 0/2.

2. **VQ-02 — mobile supporting heading loses word separation.** At 390 and 320, Editorial captures show `Make space.Stay awhile.`; Quiet/Sans 390 shows the same defect. `member-home-v2.tsx` originally has `Make space.<br/>Stay awhile.` and the 760px container rule hides that `br`. Add a literal whitespace boundary or preserve a line break. Parent reports a focused source repair; no updated capture independently inspected yet. Repair count: 1/2 reported, awaiting verification.

3. **VQ-03 — evidence limitation, not a production defect.** Original captures contain Next development overlays (`Compiling…` or the N indicator), covering portions of study/support text. Candidate images establish layout but cannot establish a clean final presentation. Inspect the persistent exact-image built candidate and record fresh evidence without these development overlays. No implication that these overlays ship in production.

## Image findings against scope

- G03.A01 / G03.A04, visual fidelity: PASS for supplied Editorial images at 1440, 768, 390 and 320, subject to VQ-02. Compared with original approved G01.1 HomeScene and its 1440/390 captures: church-first wordmark, restrained forest/paper treatment, local serif headline, generic landscape, emphasized final hero line, dominant latest-study card, quieter supporting card and modest platform footer remain recognizable. Canonical tenant colors legitimately differ from gallery fixture colors. Future navigation/cards and synthetic verse/journey data are intentionally omitted; no fabricated content requested.
- G03.A01, responsive image inspection: PASS for visible wrapping and absence of horizontal clipping/overlap across those four captures, except development overlay obstruction under VQ-03. 320 date/title/action stacking is orderly. Mobile Home/Studies links remain readable and separate. Full-page capture length alone is not a failure of routine viewport fit for a member reading page.
- Quiet / Sans serif 390: PASS for visible template/typeface differentiation and reflow, subject to VQ-02. Landscape is removed, headings use sans serif, church identity and latest-study hierarchy remain visible.
- G03.A02/A03/A04/U01 categorical builder, actual actions, accessible target sizing, keyboard/focus, text zoom and narrow embedded preview: NOT RUN independently. Images do not prove click behavior, computed target bounds, zoom, or backend semantics. Static styles declare 44px navigation/builder targets and 46px study actions, but that is not measured runtime evidence.
- G03.A03 actual saved preview/review/publish/restore and canonical content: NOT independently verified. The displayed church/study strings are inspected only as parent-supplied local browser evidence. No human publication or live pilot activation inferred.

## Actual reviewer tool actions

- `exec_command` / PowerShell read the immutable task, own VISUAL-QA role, homepage-v1, scoped G03 HOME/ADMIN handoffs, explicit G01.1 and mobile approval records. `rg` located relevant HomeScene, gallery CSS, manifests and assigned evidence. Relevant HomeScene and module CSS were read; no game specifications read.
- `view_image` directly inspected G03 `home-1440.png`, `home-768.png`, `home-390.png`, `home-320.png`, `builder-mobile-preview.png`, `home-quiet-390.png`; directly compared G01 `evidence/home-1440.png` and `home-390.png`.
- Read relevant builder nav markup and stylesheet declarations plus the winning workspace nav rule to identify VQ-01. This is source specificity evidence, not a claim of browser computed-style inspection.
- Wrote only this review document. No source edits, tests, browser interactions, publication, cloud/DB changes or approval actions.

## Remaining independent pass

Parent will provide the persistent exact-image candidate URL and synthetic login details. Inspect the built candidate in an actual browser; verify both reported repairs, categorical tasks and Help, all three embedded widths, public 1440/768/390/320, 200% text/zoom reflow, keyboard/focus and target bounds, real canonical church branding, and visible member study actions. Coordinate with parent before any fixture save/publication mutation. Until those actions occur, interaction acceptance remains pending.
