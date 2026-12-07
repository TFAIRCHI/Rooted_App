# Study workflow fixes — November 15, 2026

Release tag: `study-fixes-20261115-1`.

## Changes

- Migration `042_contributor_review_and_delete.sql` repairs existing active contributors' approval and study deletion grants, preserving other grants and auditing each repair. New contributor invitations already contain these grants. Reviewer selection continues to exclude self and inactive users, and remains scoped to the church team.
- An explicit series start date preserves every planned study section. Every-other-day requests starting November 16 retain November 16, 18, and 20. Single-study requests retain their single date.
- Series creation generates a separate private image candidate for each study using only that day's theme and objective. Prompts request simple visuals without text, dates, panels, quizzes, or infographic layouts. An explicit request for an image for the first study only remains supported.
- Image previews appear in the main conversation. Each image requires explicit confirmation and alt text before attachment. Contributors can request adjustments to a candidate directly in the co-writer; a replacement candidate requires fresh confirmation. Manager review requests wait for outstanding image confirmations.
- Drafting instructions explicitly require distinct sermon sections, two numbered recap questions, and a designated memory verse in each day's study text when requested.

## Validation

- Repository lint, generated contract check, frontend/backend TypeScript checks passed.
- 23 targeted backend scheduling, planner, provider-schema and lifecycle tests passed.
- Workflow integration suite passed, including three alternating dates, three distinct image tasks, no automatic attachment, and editing an unconfirmed candidate.
- 10 frontend tests passed for contributor review, deletion, and visible image confirmation/adjustment.
- Both Linux amd64 production images built successfully.
- Provider calls in tests used fixtures. No production sermon or billable image was created during validation.

## Artifacts

Registry: `rootedtogethercr-dudpd0aebzeqewa2.azurecr.io`.

| Image | Manifest digest |
| --- | --- |
| `rooted-backend:study-fixes-20261115-1` | `sha256:4405e605e8118c37877d7ee70163a53289447d76ec4046105c9cdafedd7cccbb` |
| `rooted-frontend:study-fixes-20261115-1` | `sha256:9d3e109eb1e44a694599aea11b0b954f183eec36ce0a3750ef3a6f39cc39f05d` |

## Rollout

Production migration execution: `rooted-migrate-oyvq2us`, succeeded before API rollout.

Previous API/worker image: `cowriter-schema-20261113-1`. Previous worker revision: `rooted-worker--schema1-111326`. Previous frontend image: `reader-responsive-20261113-1`.

Runtime rollout completed:

| Service | Revision | Verification |
| --- | --- | --- |
| API | `rooted-api--study-fixes-1115` | Healthy, RunningAtMaxScale, latest ready revision, 100% ingress traffic |
| Worker | `rooted-worker--study-fixes-1115` | Healthy, RunningAtMaxScale, exactly one active revision and one replica |
| Frontend | `rooted-frontend-centralus--study-fixes-1115` | Healthy, 100% traffic; prior healthy frontend revision retains 0% |

The migration console logged `Migrations applied`. API container readiness returned HTTP 200 with `database: connected`, `schema: current`, and `tenantIsolation: enforced`. The public homepage, `/studies`, and `/api/v1/auth/options` returned HTTP 200. Worker console log inspection showed no emitted application errors in the sampled tail; this alone does not prove a provider job executed. Existing configuration and secret references were preserved by image-only updates. The old worker was deactivated before deploying its replacement. The additive migration can remain during image rollback.

Live signed-in contributor approval/deletion and billable image generation were not exercised against production user content. Local API and UI regressions cover these flows; provider outputs used fixtures.

Existing incorrectly created studies are retained. These fixes affect new creation and image review; no production content was automatically deleted or regenerated.
