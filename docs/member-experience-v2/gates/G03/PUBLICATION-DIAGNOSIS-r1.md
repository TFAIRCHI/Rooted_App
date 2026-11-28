# G03 publication diagnosis r1

At 2026-11-28T23:52:27.902Z, the existing production API process on the expected `rooted-api--g03-homepage-r2-1128` revision confirmed global enablement true, exact strict pilot allowlist true, and effective pilot enablement true.

The pilot has one visible publication head, version 1, with one exactly matching head-selected safe snapshot, version 1, created at 2026-11-28T23:48:12.018Z. The production module's existing pure `verifyHomepageSnapshot` returned PASS. Its immutable published configuration has `modules.homepage=false`, `modules.studyReader=false`, and configuration version 1.

This establishes that publication occurred, but the published homepage visibility is off. The public read path deliberately returns `homepage.published=false` when the verified snapshot's effective `availability.modules.homepage` is false. The observed result is explained by the saved published configuration, without an environment, allowlist, head/snapshot mismatch, or snapshot integrity defect. This check does not inspect private draft state or prove where a UI checkbox changed.

Private publication/review counts, their timestamps, workspace current version, and workspace staleness were not queried. Empty-permission runtime RLS does not authorize those private rows. Parent initially authorized an existing full-template read-only metadata job as fallback, then explicitly stopped that fallback once the public-safe evidence established the cause. No job was started; unused local preparation scripts were removed.

Next action is a real administrator UI operation: select Start new draft to bind the new draft to the current canonical brand after publication, visibly check the homepage module, save, preview and confirm the exact new review, then publish the new version. Verify the resulting public DTO before declaring G03 complete. No application source change or deployment is supported by these findings.

Evidence: `production/publication-diagnosis-runtime.cjs` and `production/publication-diagnosis-runtime-result.json`. Executed with existing `production/cloud.py exec`; SQL used `BEGIN READ ONLY`, explicit pilot tenant context, blank user context, and empty permissions. No sessions, user identities, private content, actor IDs, capability arrays, provider/media GETs, application mutations, deployments, or migration-job execution were used.
