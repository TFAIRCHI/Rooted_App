# Local implementation checkpoint

Production continuation is isolated in branch `release/cowriter-v2-production` at `C:/Users/tyler/Documents/Rooted_App_cowriter_v2_production`. Release commit `d8a2f6a1a4f2938c1fa3c7e9c2b0208b35c7af6c` follows candidate `5a50608f69ab2693af58f3aac642524b3dce050a`. Production image builds used a Git archive of the exact commit. The shared workspace and its pending unrelated changes were preserved. [Production baseline and rollback](RELEASE_AND_ROLLBACK.md)

Frontend and API now serve follow-up commit `d4ff50bda992c8e05aed9257a183a25098a9535a`, built by ACR runs `ca3` and `ca4`. The worker serving source is still `d8a2f6a1a4f2938c1fa3c7e9c2b0208b35c7af6c`. Both commits are recoverable on the isolated production branch. [Serving images](evidence/production-serving-final.json)

Shared workspace baseline `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908`. The shared index, checkout and existing work were preserved.
Continuation parent `137bc023212717769531bb8f644db5ee2a1d194c`.

Isolated source branch `checkpoint/cowriter-v2-final-local-20261206` at commit `fb9331c93ba5a0f725777f2d0c809ac4aef42e1c`. This commit contains the Co-Writer-owned source files and focused tests. Shared integration seams contain pre-existing edits and are captured separately.

Exact scoped working-copy overlay `.local/cowriter-v2-recovery/20261206T041006Z/scoped-source.zip` with SHA-256 `48f74c9f1c84dff36f8ec0226e90e0be9ccdf95d0d29b9a8d0a9a2a7b29f0420`. It excludes data, credentials and unrelated dirty files. It records shared integration seams as tested, including prior edits in those files. Inspect and reconcile these seams with the target baseline before applying them. The overlay and owned commit require the correct release dependencies and migration lineage for a standalone build.

The archive is local to this workspace. The hashes below allow verification after extraction into a separate directory. Compare the target database migration history before packaging any serving image.

The separate deployable-source candidate is branch `checkpoint/cowriter-v2-serving-candidate-20261206`, commit `5a50608f69ab2693af58f3aac642524b3dce050a`, with reader release parent `fc71d4b943e05d587196971bc496aae2f86e72bc`. This branch retains the release's reader/core and people routes, the protected design gallery and member-experience schema checks. It includes the audited YouTube panel URL-prefill change and Co-Writer integration seams. The frontend production build, backend deploy-source typecheck and nine focused tests passed from the reconciled snapshot. No registry image or serving revision was created.

| File | SHA-256 |
|---|---|
| `backend/contracts/cowriter-v2.ts` | `3651b580da34dc62d1a9f3db3d665374eb6cb30a369c06629f468cf83fe83145` |
| `backend/contracts/sse.ts` | `7b5f4927b2acb28ae925fd80a94d420bd2287666839ddb8a22f3a76cef4aad63` |
| `backend/migrations/055_cowriter_v2.sql` | `cc1c06a8eacc699f80eb162899cb1846a42bf577d43b1ac9f3f22e3e31bf61ee` |
| `backend/scripts/cowriter-v2-live-probe.ts` | `62eb82fd800310cdb8ea7792d99e0140f796fc86c24edb558802172cd7f0b616` |
| `backend/scripts/cowriter-v2-speech-probe.ts` | `f80e217c48bbf50ae0896d35158c64d7d6cf730de77c70f2a504e12d3d70de0d` |
| `backend/src/api/core-routes.ts` | `3fe6222dda9e86413a492eb1d3c977046551f04647189220bd8b2109d313db78` |
| `backend/src/api/cowriter-v2-routes.ts` | `1221549d7d73bebc1ebf6da03c89279c0f17d736cdbe8976c33d27928b683cad` |
| `backend/src/api/people-routes.ts` | `d1c0f979152c8bfb0a93bbf2814576e0b1c1ffbe2f9cd014187c4c8c522e9447` |
| `backend/src/api/privacy-routes.ts` | `f18027ff59cd08b77ad56c782f4422005ea143cf1866e1b6bbacbcc28335ad0d` |
| `backend/src/app.ts` | `b23426c70258aaa4e078404b3db8ce0fa263220d9801058086013cd5f53c7c5f` |
| `backend/src/auth/routes.ts` | `7186bc5b566ee34f2a22ec9b000baf29ae9ee1a7164fc21de46c81d09c38210d` |
| `backend/src/infrastructure/cowriter-preview-seed.ts` | `d7db2785a4e9062895403af82b637a19c1c94d104370e7faec50d9852caf4fa9` |
| `backend/src/infrastructure/cowriter-preview.ts` | `4925f8c0380e994a3e9062b9360d456edec862578bb06afd8774ea9c3b14f193` |
| `backend/src/infrastructure/database.ts` | `1ba026f846d6b2fddde18930cf29b5a60cab4ced4a4f2f9ebb93dd76e0b177a9` |
| `backend/src/infrastructure/migrate.ts` | `e8f24b64d6f93b3b6086f02b534a766363bdf8637a225697def29ecd825a3049` |
| `backend/src/integrations/cowriter-ocr.ts` | `b95f00401df40946e2e0acac7e1e90a4ee43f782890bb738f3ab5ec73bc9bd65` |
| `backend/src/integrations/cowriter-speech.ts` | `b247c95b54b3f1ab3aa17cf0694211239b7fd0c9f0c314096a51bbbab0daca1c` |
| `backend/src/integrations/cowriter-v2.ts` | `b6a95bbe435e49fc71e8d6670e25eac58fffc75f681dfae02bb820c6647baf26` |
| `backend/src/integrations/cowriter.ts` | `dd954ce8268e1bc783668bd4498b89da17431dd799a32547d603e3c015b4eb01` |
| `backend/src/integrations/ingestion.ts` | `7f0e00add7445053763e16c27d342b938c9317a8359c67471ad71ebb657075d6` |
| `backend/src/integrations/responses-stream.ts` | `b9365b1b3fdd543296d3b0c3e5d4b23217233fddbaf9d300f7acc927dd7d3ad7` |
| `backend/src/modules/cowriter-v2-audio.ts` | `25023bbb6e8e17669c2f9f24dbf50b930cbe6485abe74d5ceb5b13e9b71c69de` |
| `backend/src/modules/cowriter-v2-batch.ts` | `f78d2b0553e25b03639eb205eef45f59e09bda605e0dc7ec62121079c68e897e` |
| `backend/src/modules/cowriter-v2-calendar.ts` | `a913f1b070f7b719d057d1f53966564be4c3d35bc8028ec46ea795b3f32c959e` |
| `backend/src/modules/cowriter-v2-capabilities.ts` | `c094b5d96d1e346b095b8db12a255fd7319308b69829344c9a48b5dca38ac2b3` |
| `backend/src/modules/cowriter-v2-images.ts` | `00f1d738dc02d09a825b1c3cc501872f3d59ac56b1c8575af71cdef5f171afa9` |
| `backend/src/modules/cowriter-v2-native-sources.ts` | `e46b2e8792eb8a4b2dd1628a33bfa93232860440e96975cde6a78c1f1c1160b6` |
| `backend/src/modules/cowriter-v2-orchestrator.ts` | `4e46cf173621b703a6a20ac16b54ad761e888f64f7dbfaf3f15cdb1a75d26d41` |
| `backend/src/modules/cowriter-v2-revision.ts` | `ecfec1203a21877269896269396253593b132184f2bd0801f1f686c5279f5734` |
| `backend/src/modules/cowriter-v2-source-retrieval.ts` | `59a0a49eb7a5e8ad1096402cda8bd1e25b02d1a6ad311c51012ab3d548c1ba8e` |
| `backend/src/modules/cowriter-v2-stream.ts` | `05d53286b0777c1ca7c5cb300effff0de62b83de8f8a20dcca8cd048a78182cf` |
| `backend/src/modules/study-group-assignment.ts` | `0346973c6d71433c58139517de772b5a63df623267ac3ca1a5fdfe15e7e7a397` |
| `backend/src/modules/study-publish.ts` | `75381e5b4ca3147904c21997e63cbbf4af1ec8549b82a9b8adb295e6bb3b6ef2` |
| `backend/src/modules/study-review-request.ts` | `30b1687a90308ac2f965a2eb63f98a71dcbc7956da23dcffbc33923671786308` |
| `backend/src/modules/study-workflows.ts` | `21fc7c93a8df0f26087cbf2a08afef2a8b318ebdd08ba0d05b79fad7a7c3a3f6` |
| `backend/src/workers/worker.ts` | `a8237aa86133144eac697374fa0fb8c0b928895e403cae3a2fc0dfd84dc0e80c` |
| `backend/tests/e2e-server.ts` | `8acd9311cfe3b17c0a7802b1b0b9cc8c5c1770ca9bf8365de7c515aa9376625a` |
| `backend/tests/integration/cowriter-preview.test.ts` | `b08f6b693901fcaea558899084972881d7533fb2b0e2e28628c25ec20f317a33` |
| `backend/tests/integration/cowriter-v2.test.ts` | `10ce478d948ebd0807021cbe804ad3bb58b9519f43e115d97c66438fb2fff457` |
| `backend/tests/unit/cowriter-v2-stream.test.ts` | `bbdaea093f7b11e15d9b3559da033d49b8e8a862138ff662a4f5f4d3da4f62d6` |
| `frontend/app/[route]/page.tsx` | `ea93903f786e080432f5ec222823441246548a9abc439159633a5d085e29cb56` |
| `frontend/app/cowriter-v2.css` | `8932b38855f5d2b65f8c0a723953794d9f47dca55648142c4eea82b868d73f6f` |
| `frontend/app/layout.tsx` | `19c10c21e636f21e4c41c0bb4b21d0daa1ea2bf1fd02d13cceb5bfa96b8e3e31` |
| `frontend/components/conversational-cowriter.tsx` | `1c4dbb4347ea681f12a5141629a563c80c97002584e855a0ba7e1b6af31cd432` |
| `frontend/components/guided-study-cowriter.tsx` | `217fdcbca75ed148ee58f123531c51930798ea27c499ba1699e96d8b3d0248bb` |
| `frontend/components/video-source-panel.tsx` | `ab3431ce3d24e0be30b017a73c76856d4bcc3e4aa7f6c9d78b5f78e966463cfe` |
| `frontend/components/workspace.tsx` | `29807b35fe8d24b47f03dab337d872d458b332a1a0fc4b1f8108accbfd85008f` |
| `frontend/e2e/cowriter-v2.spec.ts` | `c820da80c0ad0f6c7d93eea321f3246bee67d154d7ef761607d4ad8d6abccdf9` |
| `frontend/e2e/fixtures/cowriter-synthetic-clip.mp4` | `4ff58c3573d77b99b65b32b53931e4a3b1ad1f8ebbf2bab99cdb900aeebb2cca` |
| `frontend/lib/api.ts` | `7e8f759490cc1073c4e2d651447b6a10ea8703d8cea2591ab49c7da59cd27d3e` |
| `frontend/lib/cowriter-v2-sources.ts` | `38f7265deb81dcaf09b37fb33cae5dd9535bc4e17990860bdb672d7605269bbc` |
| `frontend/next.config.ts` | `ddcb9c028c953c029d9735e1f651c0b9496ef3c66d1de67fdc73051b96e8e575` |

[Validation evidence](VALIDATION_EVIDENCE.md) · [Release and rollback](RELEASE_AND_ROLLBACK.md) · [Gate tracker](IMPLEMENTATION_TRACKER.md)

## December 6 release candidate

`59b92505834c069ff329b84f52c2f82694ba31d9` on `release/cowriter-v2-production` in `Rooted_App_cowriter_v2_production`. Parent and immediate rollback source `d4ff50bda992c8e05aed9257a183a25098a9535a`. The shared worktree and existing unrelated changes were kept outside the release commit. ACR builds ca5 and ca6 consumed a minimal archive of that commit.

Test-only follow-up `f8f773932641229f47870a5159555a1820011be2` verifies the exact section-title resolver using remembered study focus without a selected-study chip, plus the attachment menu at tablet width. The deployed application source remains `59b92505834c069ff329b84f52c2f82694ba31d9`.

## Structural authoring release checkpoint

Exact application source `86bd4a78d8b98c12a273a0b0941b1da8a99c082c` in the isolated production worktree on `release/cowriter-v2-production`. Parent application release `59b92505834c069ff329b84f52c2f82694ba31d9`; intervening `f8f7739` added tests only. The dirty shared worktree and generated Next.js type file are excluded. No database migrations or worker job format edits.

## Adaptive release checkpoint

Isolated production worktree commit `7e051788fa2cf9cd87ccf0c0b987d5454cdf4ccd` follows `86bd4a78d8b98c12a273a0b0941b1da8a99c082c`. Build inputs were archived from the exact source commit. The shared dirty worktree, pre-existing dependency link and generated Next.js file are outside the release commit. No migration or worker job format changes.

## End-to-end private authoring release checkpoint

Application source `1ca0867bccd64295266fa20f5b04a217b0bc06bd` follows `7e051788fa2cf9cd87ccf0c0b987d5454cdf4ccd` in the isolated production worktree. The previous release's recovery images are retained. Browser-generated types and unrelated work are outside the commit. ACR cab and cac use that exact archive. No database migration or queue format change is required.

## Configurable monthly Co-Writer allowance

Source `b8ba090e1dcb951621af3dff2d2d4414ae24473c` removes the additional 200,000-token ceiling from V2 and the legacy conversational API. Both use the church's stored monthly setting. New records still default to 200,000 until an authorized administrator changes the value. The existing settings form accepts 1 to 100,000,000 tokens. Schema and job formats are unchanged.

## Durable intelligence release and checkpoint

The accepted authoring source was `1ca0867bccd64295266fa20f5b04a217b0bc06bd`. Its deployed API had the subsequent monthly allowance fix `b8ba090e1dcb951621af3dff2d2d4414ae24473c` when this work began. The isolated production branch preserves both. Shared workspace changes were excluded.

`98e88aecd00fd69b46bfc15ea5efb3a181b1cd58` introduced additive migration 056 and the domain-neutral task handler. ACR cae built it. Migration execution `rooted-migrate-l3pa3os` applied it successfully with the existing migration job and explicitly supplied entrypoint. An earlier image-only execution started the application server rather than the migration command and made no schema changes. ACR caf then built `7f96035fec373d37254d4dca96393816b1e14ebc` with the OCR Scripture reference fix. The versioned conversation memory follow-up is `f083935703735d25779f9e995d385df771019144`, built by ACR cag. It adds optional turn-result metadata and uses the same schema and task version.
