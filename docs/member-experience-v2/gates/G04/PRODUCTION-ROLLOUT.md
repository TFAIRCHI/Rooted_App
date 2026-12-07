# G04 production rollout

Source freeze b6b007dd34fcf0607e6d6e586e7cc3948a2216ad. Immutable backend source 823287fd93e4770c6502d5c48de07b7d07e819b8 was reused through the two frontend focus fixes. Final Linux stages and registry images are bound in stage/CANDIDATE.json and production/artifacts.json.

The production baseline captured the prior API and frontend revisions, existing Co-Writer worker and persistent migration job, configuration fingerprints, and actual live Victory homepage v2. Applied through the established Azure image-only path. No migrations, schema changes, application configuration, worker deployment, provider settings, preview grants, authored content or notifications were included in the promotion.

Backend revision `rooted-api--v2-g04-study-1201` was submitted first. The initial frontend precheck observed the API still becoming ready and exited before any frontend mutation. A focused read showed the exact API revision subsequently Healthy, active and latestReady with one replica. The frontend precheck was repeated after readiness.

Pilot activation uses the real church administrator review and publication. See PILOT-ADMIN-REVIEW.md. The protected rollout and production verification evidence are separate from pilot activation.

Final exact revision verification **PASS**. The API and frontend revisions with suffix `v2-g04-study-1201` were both Healthy/latestReady with 100 percent traffic. Runtime template, configuration and identity fingerprints, the Co-Writer worker and the persistent migration job matched preflight. See production/final-cloud.json.

The signed-out post-deployment smoke passed. Existing marketing, Victory Baptist homepage, public list and canonical study reader returned 200. The published homepage v2 DTO matched the preflight fingerprint. The enhanced experience remained 404, provider calls were zero, preview remained protected and auth options matched. See production/production-postdeploy-smoke.json.

Recovery images are in production/preflight-cloud.json. Before pilot activation, revert the affected app images in reverse order if necessary and verify legacy smoke. After activation, a reviewed configuration that switches off Study Reader retains the homepage. The gate remains DEPLOYED_PENDING_VERIFICATION for the reviewed pilot activation. Live synthesis and cloud audio retrieval were outside the bounded verification. Real playback used the synthetic stage asset.
