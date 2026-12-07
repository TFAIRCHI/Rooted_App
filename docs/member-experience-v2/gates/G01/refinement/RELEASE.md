# G01.2 verified protected release

Source2829ccc925149c6229ea36527f234bb0c43ca86f; tagv2-g01-simple-20261127-2; design/manifests/G01.2.json. Owner explicitly approved G01.1 and requested this wording/task refinement before G02. Original G01.1 references remain intact. Target https://rooted-together.com/admin/design-preview only.

| Component | Immutable ACR manifest | Revision | Verified |
|---|---|---|---|
| API | sha256:9a5577969f7afe6a211ad15616ac0300a0203084d419509c3c529b59409cb837 | rooted-api--v2-g01-simple-1127 | Healthy,1 replica,latestReady,100% latest-revision traffic |
| Frontend | sha256:91671518ea55892512b58eb0d58ffabf7d8e813aab15419b48f7328a8fd8ab26 | rooted-frontend-centralus--v2-g01-simple-1127 | Healthy,1 replica,latestReady,100% latest-revision traffic |

Existing Linux amd64 Docker targets, existing ACR and Container Apps manual rollout used. API verified before frontend promotion. Initial registry push authentication failed with no production mutation; refreshed Docker login through existing Azure ACR token via stdin, with no token output, then both pushes succeeded. No resource, grant, environment, scaling, schema, worker or provider setting changed.

Post-release API console readiness200: database connected/schema current/tenant isolation enforced. Runtime module g01-preview-2 SHA256db7cbd6fdd091c42038feb147f3975660e6e3c96f55b3a37bc3980c706d8f6ed. Exactly one configured platform subject; fingerprint1d0112350d4fb234 unchanged. Existing MFA and church roles preserved. Direct authorization unit checks include missing/invalid sessions, fresh MFA, wrong subject/church-admin denial, revocation and success. Owner positive production access was previously verified at G00 and G01.1 reviewed/approved; no new owner session token was read or minted and no new authenticated owner browser run is claimed.

Actual production Chrome smoke after latestReady/Healthy: signed-out preview returns locked page200; API401; no-store/noindex;1440/390 no horizontal overflow; auth options localIssuer=false/demoLogin=false/accessBasedLogin=true; public home/church page/existing published-study reader200. First preliminary smoke ran during frontend activation; final smoke repeated only after verified ready revision. Worker remains rooted-worker--ux-migration-1122 and its ux-migration-20261122-1 image unchanged.

Preflight: EVIDENCE.md; independent SECURITY;219-state independent fit batch plus final six named-state fixes;10 behavior checks,6 edited previews,6 required scores; local speech guards;16-screen axe with focused contrast repair; text200%/dialog focus/Escape. Root lint/contracts/typecheck/build and targeted auth tests passed. No hosted CI/full repeated suite/manual physical device claim.

Recovery: previous accepted G01.1 API4775931534de01ca6feec88ce02b37e7ed7222b58614df88a4b83c814ba89568 and frontendcbca138e8a14e94268097e644f53f27967b29d834e308bdca16634d3837997f6 registry digests; keep the grant, worker and all settings. No migration/data reversal needed. No rollback invoked.

Result: G01.2 owner-directed refinement COMPLETE, verified protected deployment. G00/G01 remain14% total deployed completion; prototype work is not counted as production games. Continue G02 unblocked foundations. D010 still prevents foundation promotion until isolated staging/equivalent is resolved.

LATEST OWNER DECISION: current G01.2 explicitly rejected (design/REJECTION-G01.2.md). Previous completion/continuation language is superseded. G01 reopened; rollback destination pending; no rollback executed and no further promotion. Staging approval alone does not resolve rejected design.
