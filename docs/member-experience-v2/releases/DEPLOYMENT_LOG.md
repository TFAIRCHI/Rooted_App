# Deployment log

2026-11-27UTC — G01.1 protected interactive gallery v2-g01-gallery-20261127-1 technically deployed and verified, API/frontend v2-g01-gallery-1127 Healthy/latestReady/100%. Exact digests, source b272c0c and recovery references in gates/G01/RELEASE.md. No new resources/schema/worker/member data/provider changes. All95 design scopes remain unapproved; G01 DEPLOYED_PENDING_VERIFICATION awaiting D009. Completed gates1/18; deployed completion4%, not14%. URL https://rooted-together.com/admin/design-preview. No rollback invoked.

G00 final verification: owner confirmed actual authenticated report loads. G00 COMPLETE; deployment credit4%,1/18 complete. See gates/G00/OWNER-ACCESS.md. Earlier pending-owner notes below are historical.

2026-11-26: G00 protected production preview v2-g00-preview-20261126-1 deployed on existing API/frontend; both Healthy, latestReady and100% traffic. See gates/G00/RELEASE.md for immutable digests and previous compatible images. No new resources/schema/worker/member-record changes. Live URL https://rooted-together.com/admin/design-preview. Exactly one immutable platform identity assigned independently of church roles, existing MFA retained. Actual owner browser access pending; G00 not COMPLETE, no completed-gate credit. No rollback invoked.

Historical pre-rollout note:
No initiative gate deployed. Existing production November 23 release is baseline evidence only, not G00 credit. Protected preview target unresolved (D001).

G01.2 — v2-g01-simple-20261127-2, source2829ccc925149c6229ea36527f234bb0c43ca86f. API/frontend v2-g01-simple-1127 Healthy/latestReady/100%. Immutable digests and runtime/access/old-reader evidence: gates/G01/refinement/RELEASE.md. Owner-directed wording/task-layout refinement COMPLETE; worker/config/grant unchanged. No migration, resources, real data/provider writes or rollback.

G02 — source 6b32389baab84e46b12a51f0d60c65b61f6534ba, v2-g02-foundation-20261127-2 exact local candidate verified; canonical048→049 upgrade and prior-image recovery pass. Proposed isolated equivalent localhost3322; owner D010 decision pending. No approved staging or production G02 deployment credited. Detailed records gates/G02/RELEASE.md; new flags/providers OFF, grants unchanged.

G01.2 ROLLED BACK at owner request → original G01.1. Revisions rooted-api--g011-restore-1127 / rooted-frontend-centralus--g011-restore-1127 Healthy/latestReady/100%; immutable original digests in gates/G01/rollback/RELEASE.md. Protection, runtime hash, readiness and public-study smoke passed; grant/worker/data unchanged. No database reversal. G02 promotion remains held and old candidate invalidated.

G01.1 mobile repair: frontend rooted-frontend-centralus--g011-mobile-1127 Healthy/latestReady/100%; digest1f2eb85ab9a2216fe16c9c85eee18af68b606232d01ea901b8cb7f508b4b2722. Built from clean b272c0c plus seven CSS files (3d09d185); API remainsg011-restore-1127. Exact image mobile flows and live static hash/protection/public-reader verified; see gates/G01/mobile-review/RELEASE.md. Owner now approves retained G01.1 plus repair; G01 COMPLETE. No schema/member/provider changes. G02r3 rebuilt and verified locally; no approved staging/production credit yet.

G02 VERIFIED PRODUCTION RELEASE - v2-g02-foundation-20261127-3, API/frontend g02-foundation-1128 Healthy/latestReady/100%, migration049/49hashes verified. Same accepted local-stage images promoted after explicitD010 approval; exactdigests/metadata/recovery andtwoCLI failuresbeforeSQL in gates/G02/r3/PRODUCTION-RELEASE.md. AllnewfeaturesOFF; canonicalpreviewgrant1/1d0112350d4fb234 unchanged, worker/providers/env/jobtemplateunchanged. Actualpublicstudyreader/protection smokePASS, liveaudioGETnotinvoked becauseproviderlazygeneration. G02 COMPLETE;3/18gates,20%verified/deployed foundation/preview credit, no productionpilotfeaturesyet. G03 begins automatically in isolatedcontext.
