# Member home — independent draft research

Status: DRAFT; design research only while G00 rollout is pending. This is not a G01 deliverable approval, implementation instruction, gate advancement, or verified visual result. No acceptance IDs or versioned component contracts were supplied for this research. Geometry below is proposed for later review and browser verification.

## Evidence boundary

Read sources only:

- `frontend/app/c/[slug]/page.tsx`: member home data selection, DOM hierarchy, copy, links, and conditional states.
- `frontend/components/member-study-reader.tsx`: reader return link and device-local completion behavior shared with home.
- `frontend/app/rooted-member.css`: reader-specific visual overrides and one reader breakpoint at 760px.
- `docs/member-experience-v2/design/design-system.md`: unapproved system direction, canonical sizes, church-first/latest-study priority, neutral fallback and text wordmark requirement; tokens and contracts pending G01.
- `docs/member-experience-v2/agents/HOME-UX.md`: role scope, evidence accuracy and owner approval limits.

These sources establish no measured home widths, navigation shell geometry, actual theme contrast, asset availability, or rendered viewport pass. The CSS inspected mostly targets `.rooted-study-reader`; its colors, fonts and 760px breakpoint are existing reader implementation details, not approved home tokens. Parent layout and global styles were outside this research scope.

## Existing behavior established by source

Home sorts returned publications by descending `publishedAt`, uses the first as featured, and exposes up to two previous studies until `all=1`. This is latest-published behavior, not a calendar-week query. The latest card has references when present, an estimated reading time, title, reflection/application excerpt, and a “Begin this study” link. Dates use America/New_York. Home and reader calculate reading time differently; a shared estimate requires a later contract decision.

The main DOM begins with a generic Rooted-style hero (“Make room for what matters”), then latest study, a substantial Read/Reflect/Carry section, then previous studies. The computed church name appears in the footer in this file; it does not introduce the main content. Any identity already supplied by a parent shell remains unverified. Decorative hero mark/orbits and featured sun/quotation are hard-coded presentation, not sourced church assets.

Home explicitly renders service-unavailable (503), unavailable-resource (`!result.data`), zero-published, and no-previous-study states. The rhythm and previous sections render outside the latest-resource branch, including failure/empty conditions. “View all studies” is always rendered, even when previous studies are absent. No loading or explicit retry control is defined in this file. It is server-rendered with `force-dynamic`.

Previous cards use `StudyCompletionLabel`, initially “Read this study →”, then “Completed” if local storage contains the church/study completion key. Storage errors are swallowed on home. Completion is device-local evidence; it cannot support a cross-device progress claim. Reader links return to this church's home, and completion can be toggled. In development only, `preview=figma` replaces previous studies with examples and labels them completed; that is synthetic preview behavior and must never be presented as production evidence.

## Proposed church-first hierarchy

1. Compact church identity and member navigation. Use the supplied church name as a text wordmark; use “Victory” only where that is the verified tenant name. Rooted may appear as a subordinate product credit. Do not generate a church emblem, photograph, slogan, event, ministry, address, attendance figure, or testimonial.
2. “Latest study” as the first content section and primary task. The published title is the principal heading, supported by publication date, optional references, an honest reading-time estimate, short excerpt, and one primary “Begin this study” link. Do not label an older publication “this week’s” or imply a weekly publishing promise. Completion may be a secondary local status; do not claim a resumable reading position.
3. Previous studies as the next discovery section, with publication title/date, optional references and device-local completion state. Expose “View all studies” only when additional studies exist. Prefer a clear expanded list with a matching heading; final pagination contract is unresolved.
4. Brief optional reading guidance after study discovery, followed by a quiet church/product footer. It must not push the latest study or previous-study access down the page.

Use a neutral surface or simple neutral art panel when verified artwork is absent. Art is supplementary and may collapse entirely on small screens. It must not resemble a fabricated church asset or add a quotation attributed to the church. No speculative event/ministry sections. For multi-tenant review, use a clearly labelled “Synthetic tenant — example only”, a long text name, neutral styling and synthetic study placeholders; do not imply another real organization is connected.

## Proposed viewport contracts (not yet measured)

All coordinates below describe the content viewport; any existing shell must be accounted for before implementation. Keep a single semantic reading/focus order across breakpoints. Sizes are draft geometry, not approved tokens. Text grows and cards expand; no fixed-height crop is permitted.

| Viewport | Proposed composition | Required verification state |
| --- | --- | --- |
| 1440×900 | Centered content max 1120px, 160px minimum side margins at that max; compact identity row; latest section directly beneath it. Latest card may use a 2:1 text/neutral-art split. Previous studies use two columns. | Church identity, latest title and primary link visible in initial viewport with typical short content; previous-section heading reachable without an intervening promotional hero. Verify actual shell consumes no unexpected height. |
| 1280×800 | Same 1120px content cap gives 80px margins; reduce decorative space before text. Latest card retains two columns only while title and primary link remain comfortable. | Primary link visible initially with representative short content. Long title/reference fixtures grow naturally and retain action access by vertical scroll. |
| 768×1024 | 32px side gutters, 704px content width; latest card stacks text before optional reduced art. Previous cards may remain two columns only if names/actions wrap cleanly; otherwise stack. Identity/navigation may wrap. | Latest title, supporting metadata and action precede art; keyboard order follows that sequence. No horizontal page scrolling or clipped navigation. |
| 390×844 | 20px gutters, 350px content width; one column throughout; identity then latest heading/metadata/excerpt/action. Omit optional art or place it after action. Primary link can fill available width. | Typical latest title and action visible initially after compact shell; 44px minimum proposed action target; no sticky surface obscures content or focus. Previous studies follow directly. |
| 320px wide | 16px gutters, 288px content width; single column, metadata wraps, date block becomes inline metadata if needed; full-width primary link. | Long church name, long title and long reference string wrap without ellipsis hiding essential information. No page-level horizontal scrolling, lost controls, overlapping wordmark or forced narrow columns. |
| 1920px wide | Maintain 1120px cap (400px centered side margins); do not stretch excerpt or cards to viewport width. | Same hierarchy and legible line lengths; large empty margins do not become invented content or oversized decorative hero. |
| 200% browser zoom | Use actual browser zoom on canonical desktop views. Approximate CSS viewport widths become 720px from 1440 and 640px from 1280; use responsive stacking according to available CSS width. | Every link/label remains available, text does not clip and focus remains visible. Verify text enlargement separately; zoom must not depend on reduced font size or horizontal page scrolling. |

The initial-viewport target is for a representative short-content fixture, not a guarantee for arbitrary text, zoom, accessibility text sizing or unknown shell height. Content access and natural vertical growth take precedence. Do not truncate the study title or hide its action to satisfy a screenshot target.

## Required state inventory for later design/verification

Run the core states at 1440×900, 1280×800, 768×1024 and 390×844; repeat long-content, missing-art, keyboard and overflow checks at 320px, 1920px and 200% zoom.

| State | Required presentation and behavior |
| --- | --- |
| One latest + multiple earlier publications | Latest publication is primary; previous list follows; “View all” appears only if it reveals additional content. Verify chronological dates and correct church-scoped links. |
| Exactly one published study | Latest card plus unobtrusive no-earlier-studies message; no empty card grid or “View all” action. |
| Zero published studies | Retain church identity, one plain empty-state heading and explanation that published studies appear here; no fabricated study, speculative publishing date, primary study link or preview examples. |
| Resource unavailable | Retain the source-supported message asking for the church's public study link; no invented not-found/auth distinction. Hide misleading latest/previous readiness claims. |
| Service unavailable (503) | Clear temporary failure message with existing church identity when actually available. A retry affordance requires an agreed mechanism; do not claim one exists. No synthetic content substituted for failed data. |
| Pending navigation/loading | Preserve sensible layout and navigation feedback; any skeleton is neutral, with no fictional title or completion. Route-loading support is unverified in allowed sources. |
| Missing/failed art | Neutral fallback or no art, without loss of study text/action. Decorative fallback is hidden from assistive technology; real informative imagery requires supplied alternative text. Home currently uses decorative art rather than a publication-image contract. |
| Missing identity/long identity | Use existing “Your church” fallback when no authoritative name is available. Wrap a verified long name; no guessed Victory identity or made-up logo. |
| Long title/excerpt/references | Title fully readable; references wrap; excerpt may use an explicitly designed preview policy but must not push controls off-card or overlap metadata. Final excerpt-length contract unresolved. |
| Completed/uncompleted/storage blocked | Distinguish completion with text, not color alone; preserve reading links in all states. Do not imply synced progress. Verify hydration label change for layout shift; blocked storage must not prevent reading. |
| Keyboard/focus/zoom | Logical church-navigation → latest action → previous links → footer order. Visible focus, no focus concealed by sticky elements, no art in focus order, clear link names, contrast measured against final theme. |
| Synthetic alternate tenant | Label fixture synthetic; verify long name, long title, no art, alternate neutral theme, and tenant-correct links/completion scoping. Never reuse real church assets without supplied authorization. |

## Decisions and remaining work

1. ORCH/design owner must establish approved component/token contracts and acceptance IDs before implementation. This document approves none.
2. Confirm existing navigation-shell ownership, church-name availability and final hierarchy with permitted shell evidence; geometry remains blocked on that input.
3. Agree shared reading-time calculation, completed latest-study action wording, archive expansion/pagination, excerpt policy and retry/loading mechanism. Existing code is evidence of current behavior, not approval for a new behavior.
4. Obtain verified tenant names/assets if any are to be used. Until then use church-name text and neutral fallback only.
5. Produce reviewed visual artifacts and execute browser accessibility/responsive checks after G01 authorization. No image generation, Figma editing, production code, tests, browser run, deployment, approval or gate transition was performed for this research.

Handoff: only this draft document was added. Source review complete; rendering/accessibility checks NOT RUN; implementation NOT STARTED. Commit and contract version: not assigned for this independent draft. Integration and deployment remain with ORCH.
