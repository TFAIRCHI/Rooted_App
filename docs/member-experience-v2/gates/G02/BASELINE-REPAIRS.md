# G02 bounded compatibility repair packets

Inputs: actual baseline logs, existing code and per-role instructions. No other games/master history supplied. ORCH issued scoped collaboration packets; this records the exact boundaries and evidence. No scope or mandatory assertion is waived.

- COWRITER: contracts/study-workflow.ts, integrations/study-workflow.ts and its integration test. Required-nullable provider wire encoding only; preserve optional persisted fields/manual schema, normalize explicit optional nulls, strict unknown/nonoptional null rejection. Scoped lint and affected4 tests pass. No provider call.
- QA: frontend/e2e/admin-review.spec.ts, core.spec.ts, reader-responsive.spec.ts, settings-views.spec.ts. Replace stale deep-link/date-card/full-editor navigation, retain all actual date-first/geometry/CRUD/reload/concurrency/review/publish/snapshot/responsive/accessibility checks. First repaired7 batch5PASS; no full33 repeat. Reader preview navigation receives its second focused repair, then stop/escalate if still failing.
- ADMIN-UX: frontend/components/settings-view.tsx only. Restore missing navigation to four implemented views using capability-filtered Settings section + Open section. One child/category at a time; preserve tenant context, current backend checks and all child content. Settings functional/role/invitation/guidance/four-view/axe test passed.
- DESIGN-SYSTEM: frontend/app/studio-stages.css only; inactive enabled Study stages button text failed axe contrast. Darken text only enough for4.5:1 against existing surfaces. No font/geometry/active-state/layout/routing change. Focused source check then parent rechecks only the previously failed core accessibility case.

Role isolation applies to every repair. Existing001–048, real roles, providers, member content and unrelated routes remain untouched. No frontend production source changed except the explicit settings navigation repair and contrast correction. The inherited false calendar unavailable warning is documented separately as D011 for its owning later UX gate.

Budget: one baseline, one focused repair per failed named case, maximum one second focused remediation if needed. Initial and first-repair artifacts retained. Final two-case run covers only core accessibility and reader preview; no hidden deletion of assertions or fabricated passing CI.
