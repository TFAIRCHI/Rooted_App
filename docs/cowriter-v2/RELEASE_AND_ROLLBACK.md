# Production release and rollback

## Authorization and candidate

The December 6 owner directive authorizes direct production replacement of the guided Co-Writer. It supersedes the earlier dedicated preview, synthetic hosted database, owner-only admission, cohort gating and version switching requirements. Other functional, privacy and approval requirements still apply. The existing Azure resource topology and domain remain in use.

- Release source `d8a2f6a1a4f2938c1fa3c7e9c2b0208b35c7af6c` continues the validated candidate `5a50608f69ab2693af58f3aac642524b3dce050a` on the production reader line.
- Production data is PostgreSQL 17 on `rooted-postgres-centralus`. Seven-day point-in-time recovery was available from November 30 UTC at preflight. The migration checkpoint execution `rooted-migrate-tk2f7o6` read `rooted` through migration 054, with all 54 checksums matching the candidate's packaged files. V2 tables were absent. The 16 existing submission-unknown jobs were classified and left untouched. [Preflight schema](evidence/production-before-schema.json)
- Migration 055 is additive. The packaged SHA-256 is `bbeca440a1baaedfd21f6d9b8ada369a31451b22815cc1955abe9b2a4256ab57`. The previous worker source successfully processed candidate-created native jobs against the upgraded scratch schema. Candidate rollback keeps migration 055 applied.
- Before cutover, public home and authentication options returned 200 and a visitor session returned 401. The last two-hour database sample reached 15.42% CPU, 56.94% memory and 13 connections. The previous seven-day memory peak was 93.35%.

## Recoverable previous release

| Component | Source | Serving revision | Retained ACR image digest |
|---|---|---|---|
| Frontend | `fc71d4b943e05d587196971bc496aae2f86e72bc` | `rooted-frontend-centralus--reader-sticky-mobile-1203` | `sha256:1f12e95aa8f2a6152d8cdd3a3e79d3b952ec68ee222c9be8ad23fc04915feb65` |
| API | `97fd5215f5b8a1263e92a875c33b90686e8545a9` | `rooted-api--listen-menu-1202` | `sha256:45bd43e0e015ef1539557a4b4fba9a5b558d4bf2edae98709a47897c1a803d76` |
| Worker | `c0d9583aae375735ea0a7594d46de22782b48160` | `rooted-worker--memory-kjv-1202` | `sha256:c75a2cdccd1cb77889f51e5b2748146ea16c354838451604bf26ede7f9af4275` |

All three prior images were verified in `rootedtogethercr`. Apps are in Single revision mode. The frontend serves `rooted-together.com` through the existing HTTPS binding. The internal API has one 0.25-vCPU/0.5-GiB replica. The existing worker has one replica and uses `node dist/src/workers/worker.js`. Preserve current secret references, system identities, probes, networking and scale. No demonstration identity or new live validation tenant is used.

## Initial production V2 release

The first production V2 revision suffix is `cowriter-v2-d8a2f6a`. The verified frontend digest is `sha256:1232c7d44823432f741112bfeda289d65fdb2c58d6fd18321a50a2186e4b4361`. API and worker use `sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10`. Registry build runs were `ca1` and `ca2`. The existing migration job applied 055 during execution `rooted-migrate-g5ye9io`. [Verified ledger](evidence/production-after-schema.json)

Existing providers and credentials were retained. Optional V2 native sources, image/visual inputs, Azure Speech, batch draft generation, group assignments and review requests were enabled on the API. Direct conversational publication and structured Azure OCR remain off. Native Study Studio retains its previous publication controls. HTTP streaming negotiates SSE and falls back to JSON and polling.

## Current production revisions

The follow-up from `d4ff50bda992c8e05aed9257a183a25098a9535a` builds on the initial V2 release. There was no schema or worker change. The frontend and API serve 100% of their traffic. Each serving component reports Healthy. [Azure serving evidence](evidence/production-serving-final.json)

| Component | Exact serving revision | Registry digest |
|---|---|---|
| Frontend | `rooted-frontend-centralus--cowriter-v2-d4ff50b` | `sha256:473f798a70bb089fd47711847550d7242c9904d194905a4ae7e637a32fa1a5dd` |
| API | `rooted-api--cowriter-v2-d4ff50b` | `sha256:c2b387bc4d8d9bfc0cd704cfd3a1cf4e748a3a09c18b1dff62e3577360840c21` |
| Worker | `rooted-worker--cowriter-v2-d8a2f6a` | `sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10` |

## Sequence

1. Use immutable artifacts built by existing ACR. Apply 055 via a single manual execution of the existing migration job, preserving its secret references. Confirm the finalized checksum and schema.
2. Update the internal API and verify readiness, permission gates and the approved optional capability settings. Keep normal Studio review and publication permissions in place. Configure the existing worker by the verified digest and leave native job formats intact. Verify one active, healthy worker revision and replica.
3. Update the frontend after API/worker readiness. Confirm custom domain traffic and actual serving digests, anonymous denial and app health. Use a real authorized contributor session for interactive evaluation. Automated validation must avoid real recipient effects and uses the remaining approved provider allowances.
4. If the release causes a critical regression, restore the three compatible previous images and recheck app readiness, HTTP traffic, worker count and unresolved queue outcomes. Preserve all existing data. Restore PostgreSQL only through a separately approved recovery operation.

## Executable image rollback

Run from PowerShell using the existing deployment identity. Confirm the active revisions belong to this release before executing. These commands preserve the current single-mode ingress, identity and scale. They restore the prior images with new revision names and leave the additive migration applied.

```powershell
$g = 'rooted_study_app'
$registry = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
$suffix = 'cwv2-rb-' + (Get-Date -Format 'MMddHHmm')
az containerapp update -g $g -n rooted-frontend-centralus --image "$registry/rooted-frontend@sha256:1f12e95aa8f2a6152d8cdd3a3e79d3b952ec68ee222c9be8ad23fc04915feb65" --revision-suffix $suffix -o none
if ($LASTEXITCODE -ne 0) { throw 'Frontend rollback failed' }
az containerapp update -g $g -n rooted-api --image "$registry/rooted-backend@sha256:45bd43e0e015ef1539557a4b4fba9a5b558d4bf2edae98709a47897c1a803d76" --revision-suffix $suffix -o none
if ($LASTEXITCODE -ne 0) { throw 'API rollback failed' }
az containerapp update -g $g -n rooted-worker --image "$registry/rooted-backend@sha256:c75a2cdccd1cb77889f51e5b2748146ea16c354838451604bf26ede7f9af4275" --revision-suffix $suffix -o none
if ($LASTEXITCODE -ne 0) { throw 'Worker rollback failed' }
```

The prior images ignore the V2 media/capability variables. Verify single active revisions and worker consumer count after rollback. Never repeat a submission-unknown provider effect as part of recovery. [Existing Azure deployment process](../../deploy/azure/ci-cd-process.md)

For rollback of the follow-up alone, substitute the initial V2 frontend and API digests above into the first two commands. The worker already uses the initial V2 backend digest. Restore frontend first so the first V2 API is not asked to accept the newer video sample manifest.

## December 6 reliability update rollback checkpoint

Before rollout, production served frontend `rooted-frontend-centralus--cowriter-v2-d4ff50b`, API `rooted-api--cowriter-v2-d4ff50b`, and worker `rooted-worker--cowriter-v2-d8a2f6a`. The frontend and API had 100% traffic to the latest ready revision. Existing recovery remains available through seven-day PostgreSQL point-in-time recovery. No database migration is needed for this update. The prior approved schema is migration 055, and the rollout preserves the existing worker and queued formats.

To roll back the reliability update, restore the frontend and API images below. Keep the existing worker at its recorded revision. The prior frontend remains compatible while Azure replaces the API, and the direct navigation already uses the same Co-Writer route.

```powershell
$group = 'rooted_study_app'
$registry = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
$suffix = 'rollback-d4-' + (Get-Date -Format 'yyyyMMddHHmmss')
az containerapp update -g $group -n rooted-frontend-centralus --image "$registry/rooted-frontend@sha256:473f798a70bb089fd47711847550d7242c9904d194905a4ae7e637a32fa1a5dd" --revision-suffix $suffix -o none
az containerapp update -g $group -n rooted-api --image "$registry/rooted-backend@sha256:c2b387bc4d8d9bfc0cd704cfd3a1cf4e748a3a09c18b1dff62e3577360840c21" --revision-suffix $suffix -o none
az containerapp list -g $group --query "[?name=='rooted-api' || name=='rooted-worker' || name=='rooted-frontend-centralus'].{app:name,ready:properties.latestReadyRevisionName,status:properties.runningStatus,image:properties.template.containers[0].image}" -o table
```

Readiness check should show the rollback suffix for the frontend and API, the retained worker revision, and anonymous access to `/api/v1/auth/session` should return 401. Previously saved private native revisions remain part of normal study history.

### Serving December 6 reliability update

| Service | Ready serving revision | Immutable digest |
|---|---|---|
| Frontend, 100% traffic | rooted-frontend-centralus--cowriter-v2-59b9250 | sha256:3aa6954c90064c952592ee9bd5bdc8fa25d2b33eec5fa087e966ebddf7cd0718 |
| API, 100% traffic | rooted-api--cowriter-v2-59b9250 | sha256:b552300ed0a861b44fb1457a34fcd7cf3e82ce21d8db93a504fec63a8543254c |
| Worker, one healthy replica | rooted-worker--cowriter-v2-d8a2f6a | sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10 |

ACR ca5 and ca6 succeeded from source `59b92505834c069ff329b84f52c2f82694ba31d9`. The API was ready before the frontend update. The production API returned 200 from its live and ready probes, with the database connected and schema current. Public home and Co-Writer shell returned 200. Anonymous session and Co-Writer status requests returned 401. The final observed 15-minute PostgreSQL maxima were 55.57% memory, 14.06% CPU and 11 active connections.

## Structural authoring rollback checkpoint

Immediate production checkpoint before this release was frontend `rooted-frontend-centralus--cowriter-v2-59b9250`, API `rooted-api--cowriter-v2-59b9250`, and a single worker `rooted-worker--cowriter-v2-d8a2f6a`. Existing migration 055 and queued formats are compatible. Structural proposals created by the new release may need to be prepared again following rollback. Already saved revisions and queued image jobs remain in application history.

```powershell
$group = 'rooted_study_app'
$registry = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
$suffix = 'rollback-59b-' + (Get-Date -Format 'yyyyMMddHHmmss')
az containerapp update -g $group -n rooted-frontend-centralus --image "$registry/rooted-frontend@sha256:3aa6954c90064c952592ee9bd5bdc8fa25d2b33eec5fa087e966ebddf7cd0718" --revision-suffix $suffix -o none
az containerapp update -g $group -n rooted-api --image "$registry/rooted-backend@sha256:b552300ed0a861b44fb1457a34fcd7cf3e82ce21d8db93a504fec63a8543254c" --revision-suffix $suffix -o none
az containerapp list -g $group --query "[?name=='rooted-api' || name=='rooted-worker' || name=='rooted-frontend-centralus'].{app:name,ready:properties.latestReadyRevisionName,status:properties.runningStatus,image:properties.template.containers[0].image}" -o table
```

Check live and ready on the restored API, HTTPS and anonymous denial on the public domain, and the retained worker. No database restore is required for application rollback.

### Active serving lineage

ACR ca7 and ca8 succeeded from `86bd4a78d8b98c12a273a0b0941b1da8a99c082c`.

| Service | Ready serving revision | Immutable digest |
|---|---|---|
| Frontend, 100% | rooted-frontend-centralus--cowriter-v2-86bd4a7 | sha256:3ff32e811a1b2e0913dff6cf3689ec13d0db6ccd693ba36ceb4f7d06e2230887 |
| API, 100% | rooted-api--cowriter-v2-86bd4a7 | sha256:8fc04703f4f09eab158324880824efad14d1fdc1c47fc3da1c503a2c2a0aeb3f |
| Worker, one healthy replica | rooted-worker--cowriter-v2-d8a2f6a | sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10 |

API live and ready returned 200, including the current schema and tenant isolation readiness result. Home, Co-Writer and Study Studio shells returned 200. Anonymous session and tenant Co-Writer status returned 401. In the 15-minute observation window PostgreSQL peaked at 56.87% memory, 15.57% CPU and 11 connections. Seven days of point-in-time recovery were available. No schema migration or worker redeploy was performed.

## Adaptive release rollback checkpoint

The immediate prior frontend and API both serve `86bd4a78d8b98c12a273a0b0941b1da8a99c082c`. Worker `rooted-worker--cowriter-v2-d8a2f6a` and schema migration 055 remain compatible. PostgreSQL reported seven-day point-in-time recovery. Saved private drafts and video revisions remain in application history after rollback. Pending blank-draft cards may need to be prepared again if rolling back.

```powershell
$group = 'rooted_study_app'
$registry = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
$suffix = 'rollback-86b-' + (Get-Date -Format 'yyyyMMddHHmmss')
az containerapp update -g $group -n rooted-frontend-centralus --image "$registry/rooted-frontend@sha256:3ff32e811a1b2e0913dff6cf3689ec13d0db6ccd693ba36ceb4f7d06e2230887" --revision-suffix $suffix -o none
az containerapp update -g $group -n rooted-api --image "$registry/rooted-backend@sha256:8fc04703f4f09eab158324880824efad14d1fdc1c47fc3da1c503a2c2a0aeb3f" --revision-suffix $suffix -o none
az containerapp list -g $group --query "[?name=='rooted-api' || name=='rooted-worker' || name=='rooted-frontend-centralus'].{app:name,ready:properties.latestReadyRevisionName,status:properties.runningStatus,image:properties.template.containers[0].image}" -o table
```

Verify restored API live and ready endpoints, the public route and anonymous denial, and one healthy worker replica. No database rollback is required.

### Adaptive release images

ACR ca9 and caa built exact commit `7e051788fa2cf9cd87ccf0c0b987d5454cdf4ccd`.

| Service | Revision | Immutable digest |
|---|---|---|
| Frontend | rooted-frontend-centralus--cowriter-v2-7e05178 | sha256:b2f849a4068d6ead6e1e4cea02ea6d3a5f3c5aed40395bfe9d5b355f2a251d1c |
| API | rooted-api--cowriter-v2-7e05178 | sha256:47d8be614a097842ba301ec80e2136b125fc1471b00f6fdc4b9ff27e3a4fcdd4 |
| Existing worker | rooted-worker--cowriter-v2-d8a2f6a | sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10 |

The serving API returned 200 from both health endpoints before the frontend switched. The readiness receipt confirmed the database connection, current schema and tenant isolation.

Both ready revisions received 100% of production traffic. The home, Co-Writer and Study Studio shells returned HTTP 200. Anonymous session and tenant Co-Writer status requests returned HTTP 401. The worker had one healthy replica. During the surrounding 15-minute window PostgreSQL reached 54.86% memory, 14.03% CPU and 11 active connections. No migration or worker redeploy occurred.

## End-to-end authoring rollback checkpoint

Production moved from source `7e051788fa2cf9cd87ccf0c0b987d5454cdf4ccd` to `1ca0867bccd64295266fa20f5b04a217b0bc06bd`. ACR builds cab and cac used the exact commit. This release uses schema 055 and the existing queue format. The new worker reads both existing and Scripture-grounded authoring jobs. The prior worker cannot finish the new Scripture-grounded jobs.

| Service | Ready serving revision | Immutable digest |
|---|---|---|
| Frontend, 100% traffic | rooted-frontend-centralus--cowriter-v2-1ca0867 | sha256:6d1add378bda0898636e17e3ef700e5525244ac7d945ec82918f1278f8029b51 |
| API, 100% traffic | rooted-api--cowriter-ocr-1ca0867 | sha256:119b76779b8397af9e73e952d36dd24fb8e41de70e71f62ccc4161ff253d1135 |
| Worker, one healthy replica | rooted-worker--cowriter-v2-1ca0867 | sha256:119b76779b8397af9e73e952d36dd24fb8e41de70e71f62ccc4161ff253d1135 |

The API's scoped OCR grant permits only the image analysis data operation at the existing Azure AI account. The first ready API revision `rooted-api--cowriter-v2-1ca0867` served the same image before these OCR settings were added.

To revert a problem confined to OCR, update the API with its current image and remove `STUDY_COWRITER_V2_OCR_ENABLED` and `AZURE_COWRITER_OCR_ENDPOINT`. For a full authoring rollback, restore the previously serving frontend and API below. Keep the new worker until new Scripture-grounded jobs are drained or canceled through the application. After that check, the prior worker image can be restored if necessary.

```powershell
$group = 'rooted_study_app'
$registry = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
$suffix = 'rollback-7e0-' + (Get-Date -Format 'yyyyMMddHHmmss')
az containerapp update -g $group -n rooted-frontend-centralus --image "$registry/rooted-frontend@sha256:b2f849a4068d6ead6e1e4cea02ea6d3a5f3c5aed40395bfe9d5b355f2a251d1c" --revision-suffix $suffix -o none
az containerapp update -g $group -n rooted-api --image "$registry/rooted-backend@sha256:47d8be614a097842ba301ec80e2136b125fc1471b00f6fdc4b9ff27e3a4fcdd4" --remove-env-vars STUDY_COWRITER_V2_OCR_ENABLED AZURE_COWRITER_OCR_ENDPOINT --revision-suffix $suffix -o none
az containerapp list -g $group --query "[?name=='rooted-api' || name=='rooted-worker' || name=='rooted-frontend-centralus'].{app:name,ready:properties.latestReadyRevisionName,status:properties.runningStatus,image:properties.template.containers[0].image}" -o table
```

The previous worker image is `rooted-backend@sha256:90073ca8c9f66d95d44b9476ff175c2ed28606aa0f00024243e85ef7b12f2a10`. Check API readiness, anonymous denial, frontend routing and worker health after rollback. Application rollback preserves native study revisions. PostgreSQL recovery retention before this deployment was seven days.

The exact final serving API returned HTTP 200 for liveness and readiness, with connected database, current schema and enforced tenant isolation. The public home, Co-Writer and Study Studio shells returned HTTP 200. Anonymous session and tenant Co-Writer status returned HTTP 401. The worker was healthy with one replica. During the measured 15-minute interval PostgreSQL peaked at 55.66% memory, 16.61% CPU and 12 active connections.

## Configurable monthly allowance release

ACR build cad used source `b8ba090e1dcb951621af3dff2d2d4414ae24473c`. API revision `rooted-api--cowriter-quota-b8ba090` serves 100% of traffic using backend digest `sha256:0c2e273750ee65fa0b3d53a2e25eb644d2de94ee29690d536907ae91ca24f33f`. Frontend and worker retain their prior images. No migration or queue format change. The exact serving API returned HTTP 200 for liveness and readiness. The public Co-Writer shell returned HTTP 200 and anonymous session access returned HTTP 401.

To revert only this release, restore the previous API image by digest. Keep the existing OCR settings.

```powershell
az containerapp update -g rooted_study_app -n rooted-api --image 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:119b76779b8397af9e73e952d36dd24fb8e41de70e71f62ccc4161ff253d1135' --revision-suffix ('rollback-quota-' + (Get-Date -Format 'yyyyMMddHHmmss'))
```

## Durable task and OCR production release

The pre-release baseline was API `rooted-api--cowriter-quota-b8ba090` at digest `sha256:0c2e273750ee65fa0b3d53a2e25eb644d2de94ee29690d536907ae91ca24f33f`, worker `rooted-worker--cowriter-v2-1ca0867` at `sha256:119b76779b8397af9e73e952d36dd24fb8e41de70e71f62ccc4161ff253d1135`, and frontend `rooted-frontend-centralus--cowriter-v2-1ca0867` at `sha256:6d1add378bda0898636e17e3ef700e5525244ac7d945ec82918f1278f8029b51`. The API baseline includes the owner-requested allowance fix.

The existing `rooted-migrate` job applied additive migration 056 in execution `rooted-migrate-l3pa3os`. The old services continue to work with the additional table and discovery function. No existing queued study job format changed. ACR caf published `7f96035fec373d37254d4dca96393816b1e14ebc` at `sha256:798553f64108722ba53f6039b2b3dfd652e63ff9b3d9d2a74bbeacbc852fec3d`. Both `rooted-api--intelligence-7f96035` and `rooted-worker--intelligence-7f96035` were healthy. API liveness and readiness returned 200, the Co-Writer and Study Studio routes returned 200, and the anonymous session route returned 401.

To remove the memory follow-up, roll back both backend services to the caf digest. If rolling back the durable execution release as well, restore the pre-release API digest and retain the current worker until the existing bounded tasks have finished, expired or been canceled. Restore the previous worker only after that check. Preserve OCR and provider settings. Keep schema 056 in place. Saved study revisions remain in native history.

```powershell
$group = 'rooted_study_app'
$repo = 'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend'
$rollback = 'rollback-intel-' + (Get-Date -Format 'yyyyMMddHHmmss')
# Restore the first durable release from the memory follow-up.
$durable = "$repo@sha256:798553f64108722ba53f6039b2b3dfd652e63ff9b3d9d2a74bbeacbc852fec3d"
az containerapp update -g $group -n rooted-api --image $durable --revision-suffix $rollback -o none
az containerapp update -g $group -n rooted-worker --image $durable --revision-suffix $rollback -o none
```

For a rollback to the pre-durable release substitute the recorded pre-release digest for each app and follow the worker drain sequence. Verify the expected ready revision, public routing, anonymous denial and a healthy worker replica.

### Current serving lineage

ACR cag built `f083935703735d25779f9e995d385df771019144` with no further migration.

| Service | Serving revision | Immutable image digest |
|---|---|---|
| Frontend, 100% | rooted-frontend-centralus--cowriter-v2-1ca0867 | sha256:6d1add378bda0898636e17e3ef700e5525244ac7d945ec82918f1278f8029b51 |
| API, 100% | rooted-api--intelligence-f083935 | sha256:9e1235abbc18d7a70f56ad3eef788bde11843a0b8563aa6f536ceadcd7b57017 |
| Worker, one healthy replica | rooted-worker--intelligence-f083935 | sha256:9e1235abbc18d7a70f56ad3eef788bde11843a0b8563aa6f536ceadcd7b57017 |

The exact serving API returned 200 for both health endpoints with a connected database, current schema and tenant isolation. Co-Writer and Study Studio returned 200, and the anonymous session endpoint returned 401. The observation window was 15 minutes. PostgreSQL reached 56.18% memory, 14.09% CPU and 12 active connections. The immediate rollback is the caf digest and keeps task version 1 and schema 056.
