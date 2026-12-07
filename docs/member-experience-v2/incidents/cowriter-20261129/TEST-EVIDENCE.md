# Co-Writer packaging repair verification

Cause established from exact production req-pc6: KJV corpus digest mismatch, stack corpus -> resolveKjv -> prepareWorkflowRequest -> queuePlan -> newWorkflow. Exact API image raw corpus SHA2561fbc6a35f4949a027f969187dbb7ca5418f86ac033ac5352d70c4fc73305031a, canonical CRLF-to-LF bytes SHA2567f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e. Existing worker raw bytes already match canonical digest. No Scripture words differ.

Source freeze bf8380abdfe3f9ef063920c25ee46461cdc29f53. Strict runtime resolver unchanged. Actual asset copier restores only CRLF pairs and requires the same approved digest; changed text fails packaging. .gitattributes fixes source asset LF across checkouts. Original source asset Git blob remains byte-identical. Independent SECURITY review approved exact inspected source.

Executed by ORCH:
- node --test backend/tests/operations/scripture-packaging.test.mjs:3/3 PASS, actual copier LF/CRLF/tamper cases with isolated guarded temporary directories.
- node --import tsx --test backend/tests/integrations/kjv-workflow.test.ts:2/2 PASS, exact ordered verses/unsupported ranges and source excerpt behavior.
- npm run lint:tooling:PASS exit0; lint-tooling.log.
- npm run build --workspace=@gather/backend:PASS exit0, backend-build.log. node backend/scripts/prepare-migrations.mjs --verify-packaged:50 validated,0 conversions.
- guarded loopback PostgreSQL54350 node --import <G03isolated-env> --import tsx --test --test-concurrency=1 backend/tests/integration/study-workflows.test.ts:1/1 comprehensive workflow test PASS (18.27sec case/24.94sec process), workflow-integration.log. Creates/migrates/seeds its own unique synthetic DB, no production DB. The logged23514 fixture commit failure is deliberately injected by the test's fail_second_day trigger and covered by rollback assertions; it is not an unresolved runtime failure.

No live PDF/prompt, owner session, paid provider generation or live study creation was used. The exact Docker image, isolated browser/API flow and production deployment are pending; no owner retry or incident completion is claimed by these checks. Existing unchanged frontend/auth/schema baselines are reused, not broadly repeated.


## Additional worker compatibility finding

Final artifact audit identified that the actual production worker still uses the older strict response validator. Existing deployed workerasset is correct, but an otherwisevalidnullablecomplete-day payload is rejected at5optionalfields by the actualoldimage and accepted by the testedcandidate. check-worker-wire.mjs and worker-wire-old/candidate.json record offline proof with0provider/0persistence calls. Existing node --import tsx --test backend/tests/integrations/study-workflow.test.ts then PASS4/4 (worker-wire-regression.log), covering strict required fields, exact source evidence, date boundaries and mocked Azure complete payload; this additional focused check is justified by the newly discovered worker mismatch, not a repeat broad baseline. See immutable WORKER-COMPATIBILITY-r2.md. Separate independent deployment-diff review and explicitworkerpromotionGO are required; no newsource/rebuild.
