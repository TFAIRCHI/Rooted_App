# Final two-case baseline repair

Initial33 browser cases:26 passed. Scoped repaired7:5 passed,2 failed. Original assertions remain intact. Final second focused remediation for these named cases; if still failing, stop and record the blocker rather than repeating the broad suite.

DESIGN-SYSTEM owns only frontend/app/studio-stages.css: inactive enabled Study stages text fails4.5:1 contrast in core date-first test. Darken that foreground only, retaining geometry/font/layout and active/disabled behavior. Focused source lint/diff check, parent actual axe in failed test.

STUDY-UX owns only frontend/components/content-editor-with-preview.tsx: sole MemberPhonePreview caller unconditionally passes compact, whose member branch bypasses the shared DraftStudyPreview/MemberStudyReader. This makes the existing phone/full reader parity requirement impossible through navigation. Restore the existing canonical preview by removing compact at that caller, preserving all other props and preview-only safeguards. Inspect own reader preview guards first; no writes, providers or live publication. Do not replace tests with simplified-article assertions. No new design or member feature activated.

QA owns the existing four repaired test files; no further test edits needed unless the source-owner contract requires a justified navigation correction. Parent reruns only date-first core and phone/full reader parity. All other passing results cached; exact frontend image rebuilt once for these repairs. No production mutation before D010 staging resolution.
