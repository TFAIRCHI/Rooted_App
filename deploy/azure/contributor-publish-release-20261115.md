# Contributor publishing correction — November 15, 2026

Release: `publish-fix-20261115-1`.

The previous contributor repair added approval and deletion capabilities but omitted `publication:schedule` for existing authoring accounts. The editor requires that capability for scheduling and immediate publication, which left an approved study with disabled actions. New contributor invitations already include the capability.

Migration `043_contributor_publication.sql` adds the missing capability to active authoring contributors with workspace access, preserves other grants, and records each repair in audit. Readers and inactive accounts are unchanged. Current human approval remains required. The migration does not publish or deliver any existing study.

Co-writer progress now derives each dated review task from its study's current approval and status. Approved, scheduled, and published revisions display completed review; drafts continue awaiting approval. The reference-check message reflects whether remaining drafts still require approval. The publishing panel explains missing publishing permission rather than silently disabling every action.

Validation: migration repair/idempotence and review-progress regression tests passed; existing workflow and lifecycle integration suites passed; six focused frontend tests passed; contract checks, TypeScript, lint and both Linux production builds passed.

Registry manifest digests:

- Backend: `sha256:c4fc62b06cffcb3af339be78c1d6ebcf4db3b1542d58c0210a18a41bf4b6ee76`.
- Frontend: `sha256:413e137150af04e9c3f115c0f9974b2c7fc58e88d9c3dc499a6536aa6e622ec1`.

Migration execution `rooted-migrate-gk4oj5t` succeeded; console logged `Migrations applied`.

Deployment verified:

- API `rooted-api--publish-fix-1115` is the latest ready revision with 100% traffic. Container readiness returned HTTP 200: database connected, schema current, tenant isolation enforced.
- Worker `rooted-worker--publish-fix-1115` is Healthy / RunningAtMaxScale, with one active revision and one replica. The previous worker is inactive after cutover convergence.
- Frontend `rooted-frontend-centralus--publish-fix-1115` is Healthy / Running, with 100% traffic.
- Public `/`, `/studies`, and `/api/v1/auth/options` returned HTTP 200.

No existing production study was published or delivered during validation. Signed-in contributor publication was verified locally using regression fixtures, not by acting on a production user's study.

Rollback baseline: backend/frontend `study-fixes-20261115-1`; worker revision `rooted-worker--study-fixes-1115`. Keep the additive permission migration during image rollback. Preserve existing app settings and secrets. Cut over the worker with a single active consumer.
