# Figma flow and shared Study Co-Writer correction — November 23, 2026

Compared the 22-frame Figma outline with the implementation and retrieved detailed Build, Review, Schedule, Group Overview, Calendar and compact desktop context. Findings and repairs are listed in `docs/ux-migration-tracker.md`.

The date planner now leads to a separate study workspace with Plan, Build, Review and Schedule & Publish navigation. Inactive stages remain hidden while draft state is retained. Save gates protect stage changes and AI requests; the selected study's URL tracks date moves. The studio uses viewport-based layout, internal editing scroll, compact previews, settings/media views and compact navigation. Calendar delivery details and group sections are nested rather than stacking all operations vertically.

One shared workspace-mounted Study Co-Writer replaces the competing planning/per-study assistant UIs. The floating launcher opens the same assistant across workspace pages. It retains private workflow history and unfinished messages, supports selected study/section context, preserves earlier per-study conversation/source readback, and continues existing orchestration and reviewed generation. Reopening through study actions preserves the current conversation. Invalid boundary section moves explain that no change occurred. These updates retain existing API authorization and approval requirements.

Final frontend image: `rooted-frontend:ux-flow-20261123-2`.
Registry digest: `sha256:8dadb6261726ffec26ea8b6fe3aff5a5a5a98a7adcf7f0d88fbb70b0e3241a7e`.
Production revision: `rooted-frontend-centralus--ux-flow-1123b`.

Validation: 21 focused component tests across the run and final focused confirmation, contracts and frontend/backend TypeScript, frontend lint, Linux production build. Eight principal browser workflows passed across the consolidated run and two focused repairs: creation/approval/publication/member interaction and withdrawal, overlapping date moves, real-worker guided drafting, conversation resume, ministry membership, modular autosave/adaptation, staged navigation, contextual reviewed section operations, provider error visibility, legacy source readback and responsive layouts.

Initial rollout `ux-flow-20261123-1` was followed by the final assistant reopen/boundary corrections in `-2`; the latter is the release artifact. API and worker remain on `ux-migration-20261122-1`. No migration, secret/configuration, scale, DNS, certificate or infrastructure change was required. No test studies or notifications were created in production.

Post-release acceptance passed: final revision Healthy, Running, one replica, 100% frontend traffic. Homepage, sign-in, People, Calendar, Study Studio and existing Victory Baptist reader returned HTTP 200 with no browser page errors. Delivered stage CSS and shared-assistant JavaScript were verified among 13 assets. Anonymous session returned 401; localIssuer=false, demoLogin=false and accessBasedLogin=true remained intact. The 390px member reader did not overflow horizontally. Authenticated workflow testing used isolated databases and controlled provider fixtures, not production church edits or live AI/SMS/email calls.

Recovery: restore frontend image `ux-migration-20261122-1` (the previous accepted frontend); keep the current API, worker and migrations. The correction does not change stored content contracts. Preserve all existing runtime configuration.
