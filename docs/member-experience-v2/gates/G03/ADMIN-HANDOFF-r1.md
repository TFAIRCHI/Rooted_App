# G03 ADMIN handoff r1

Contract: frozen `homepage-v1`, controlling final proposal addendum, `TASK-ADMIN-r1`. Source base assigned by ORCH: G02 COMPLETE `8b3101f`; uncommitted G03 worktree `initiative/member-v2-g03`. No production activation or human review is claimed.

## Owned files and integration contract

- `frontend/components/member-homepage-builder.tsx`: named export `MemberHomepageBuilder({data: WorkspaceData, session: Session, refresh?: () => Promise<void>})`. Parent supplies the current workspace/session and owns SettingsView/router/Workspace integration. Component keys internal state by church ID, so draft, preview, review and history cannot carry across churches.
- `frontend/components/member-homepage-builder.module.css`: approved G01.1 forest/paper/serif treatment within the existing workspace, seven task tabs, responsive wrapping controls and 44px targets.
- `frontend/lib/use-homepage-access.ts`: `useHomepageAccess(churchId)` returns `{access,loading,error,reload}`; `access` is server metadata `{canConfigure,canPublish}` or null. No capability inference from legacy theme/settings permissions or another tenant.

Builder imports generated safe DTOs only; root owns generation. HOME owns `MemberHomeV2`, `MemberChurchFooter`, `memberHomeThemeStyle`, `MemberHomePreview` and `MemberChurchHeader`. Protected preview is the actual backend saved-bundle preview DTO plus the canonical existing public published-study API. Header, content renderer and footer are shared with member rendering; header and study actions are inert and marked as preview. Width selection provides 390/768/1440px containers with horizontal inspection when the workspace is narrower.

## Implemented behavior

A02: Identity name/processed private logo, all eleven controlled theme tokens (three small color groups), mode, Editorial/Quiet layout, Editorial/Sans serif headings and 250-character welcome. Primary color deterministically updates action/strong-primary/white foreground tokens. Client checks mirror backend text 4.5:1 and focus 3:1 pairs. Backend remains authoritative. Private multipart upload uses current CSRF/session and idempotency key; backend owns actual-byte request digest. No legacy theme write occurs on upload/draft save.

A03: All draft/preview/request-review/review/publish/restore/history actions call real endpoints. Save uses workspace ETag; review binds exact saved bundle ID/hash; publish uses that review ID plus publication ETag. Opening preview never records review. Explicit checked review plus separate review command precede separate publication. Any local edit clears preview/review. Admin controls derive only from access metadata; contributors never see review/publish/restore. Version history is real, newest first, uses limit 20 and server cursor, and appends earlier pages. Restore creates a new draft and explicitly requires fresh review/publication.

A04/U01: Identity, Colors, Layout, Welcome, Sections, Preview, History are separate tasks with brief Help. Homepage is the only editable enabled module in this release. Unreleased sections are honestly marked unavailable; existing saved future flags are retained and never interpreted as routes. Existing section order, when present, can be changed without enabling unavailable destinations. Server errors/stale preconditions/forbidden actions have retry/reload guidance. Before-unload warns about unsaved edits; explicit reload confirms discarding local edits. Explicit current-brand refresh preserves desired identity, rejects concurrently advanced workspace versions, and invalidates prior review.

## Checks and limits

One focused static batch ran from `frontend`:

- `npx eslint components/member-homepage-builder.tsx lib/use-homepage-access.ts` — PASS, exit 0.
- `npx tsc --noEmit --pretty false` — PASS, exit 0, after initial shared renderer/safe DTO integration.
- `git diff --check -- frontend/components/member-homepage-builder.tsx frontend/components/member-homepage-builder.module.css frontend/lib/use-homepage-access.ts` — PASS.

Coordinated followups after that batch added actual history pagination, the HOME header preview prop, complete backend contrast pairs, readable rejection notes, and explicit refreshed brand binding. No repeat test loop was run. Root must regenerate history `nextCursor` and the preview safe DTO, then owns final source-freeze typecheck/browser QA. Actual browser/responsive/text zoom, real role/session flow, error injection, cross-tenant isolation, logo bytes and actual review/publish/restore checks were NOT RUN by ADMIN. No fixture session, mock publication, local fake history, impersonation, SQL review insertion, cloud action or commit was performed. Initial pilot administrator publication remains deferred to the real authenticated administrator and is not replaced by design approval or static checks.


## VQ06 focused repair 2 — source 61ec65e

ADMIN reports focused ESLint and frontend TypeScript checks PASS (exit 0), plus diff whitespace check. Only builder source changed: processed/current logo remains visible, while upload, file guidance and remove controls are retained inside the explicit Change logo disclosure. Successful processing clears the selected file, closes the disclosure and says “Logo ready. Save draft to keep it.” No save, review or publication is automatic. Empty-logo, Name, Welcome and Sections behavior is unchanged. ORCH inspected and committed this diff. Independent SECURITY approved final source; exact-artifact visual remeasurement remains pending. This entry records the specialist handoff; ORCH does not claim to have rerun those checks.
