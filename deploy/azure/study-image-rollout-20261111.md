# Study image pilot rollout — 2026-11-11

The owner completed the Portal setup for `proj-rooted-study-image-ai` (`gpt-image-2`, East US 2, Global Standard, 2 requests/minute) and private Blob storage `rootedstudyimages/study-images` (Central US). The `rooted-worker` identity has Storage Blob Data Contributor and `rooted-api` has Storage Blob Data Reader at the container scope. No application storage call or billable image request has been verified.

## Pushed release artifacts

Source commit `2aa39ae`; tag `study-image-20261111-1`. The owner supplied Docker push output showing both registry uploads completed:

| Image | Registry digest |
|---|---|
| `rooted-backend:study-image-20261111-1` | `sha256:e057faf4510a81ae24f1666fb13ede7d4e6f754d56892303cc83461468181757` |
| `rooted-frontend:study-image-20261111-1` | `sha256:5977e09ddd379aa193f86ca494d79a347aa2dfc502586ad4c8f787a0ddb3b6c3` |

The owner supplied a Portal screenshot of `rooted-migrate` execution `rooted-migrate-x1xavd5`, started 2026-11-12 04:02:06 UTC and marked **Succeeded** after 28 seconds. The execution's console log and applied migration names have not yet been independently reviewed. A later Portal screenshot shows one active `rooted-api` revision `rooted-api--study-image-202611` in **Running (at max)** state, one replica, and **100% traffic**. Its Console returned `HTTP 200` from `/health/ready` with `database:"connected"`, `schema:"current"`, and `tenantIsolation:"enforced"`. A later Portal screenshot shows one active `rooted-worker` revision `rooted-worker--study-image-11112026` in **Running (at max)** state with one replica; its 0% traffic column is expected because it has no ingress. A later Portal screenshot shows one active `rooted-frontend-centralus` revision in **Running** state with one replica and **100% traffic**. The owner reports that the editor loads and that a managed-identity Blob container `getProperties()` command printed `Blob container reachable` from both API and worker consoles. The first worker provider preflight failed with `AZURE_CONFIGURATION`; a safe URL diagnostic showed `AZURE_OPENAI_IMAGE_ENDPOINT` contained the full `/openai/v1/images/generations` request path rather than the resource root. The owner corrected the worker environment variable in a new revision and reran the preflight; the Console printed `Image provider settings valid (no request sent)`. The owner later reported successful worker/API feature activation and one generated image in the content editor. Image editing, attachment, publication, and Co-Writer visual orchestration are not yet verified.

## Release order

Follow [the manual release process](ci-cd-process.md) with a new versioned backend image for the migration, API, and worker, and a new frontend image. Do not turn on the image feature until the migration and new app revisions are healthy. The migration is `backend/migrations/035_study_images.sql`; the old app can run against the additive schema during rollout.

1. Run repository checks and build both images from the reviewed source. Record image digests and previous tags.
2. Run the migration job once with the new backend image; require Succeeded and verify the `035_study_images.sql` migration applied.
3. Update the API and worker revisions with `AZURE_STUDY_IMAGE_STORAGE_ACCOUNT=rootedstudyimages`. Keep existing app settings and managed identities. Confirm both apps still run inside the selected `snet-containerapps` network path.
4. Add the image credential as an Azure Container App **secret on `rooted-worker` only**. Set the worker environment variable `AZURE_OPENAI_IMAGE_API_KEY` to that secret reference. Set `AZURE_OPENAI_IMAGE_ENDPOINT` to the East US 2 **resource root** (for this owner, `https://proj-rooted-study-image-resource.services.ai.azure.com`), not the Foundry project URL or the full `/openai/v1/images/generations` request URL. The application appends `/openai/v1/images/generations?api-version=preview` itself. Set `AZURE_OPENAI_IMAGE_DEPLOYMENT=gpt-image-2`. Keep the endpoint and key separate from the East US text deployment. Do not put the key in a build argument, frontend setting, document, or chat.
5. Deploy the frontend image. For the first controlled pilot, set `EXTERNAL_SERVICES_ENABLED=true` and `STUDY_IMAGE_ENABLED=true` on the API and worker only after their settings above are present. Existing non-image integrations may use `EXTERNAL_SERVICES_ENABLED`; preserve their current intended setting. `STUDY_IMAGE_MONTHLY_LIMIT=20` is the default per church and can be lowered for the pilot.
6. Test one authorized image generation from the editor, then attach it as a new revision. Confirm the private preview, review and approval flow, and image on the live publication. Test withdrawal/revocation and a canceled queued task. Watch worker errors and provider usage before increasing limits.

## Boundaries and rollback

- The API needs Blob read access. The worker needs Blob write and read access. Neither app needs storage account keys. Container App production code uses its system-assigned managed identity.
- The container stays private and the Storage Account network scope stays restricted to `rooted-vnet-centralus/snet-containerapps`. Do not add broad public access to make a failed test pass; diagnose RBAC, DNS, subnet reachability, and identity first.
- `STUDY_IMAGE_ENABLED=false` on API and worker stops new task submission and worker provider calls. Existing published images remain readable if the API retains storage configuration and Blob Reader access. The worker still processes queued Blob deletions.
- Roll back API, worker, and frontend to their prior compatible revisions if the release fails. Leave the additive migration in place. If a task was submitted to the provider but its outcome is unknown, the worker marks it `submission_unknown` rather than automatically making a potentially billable duplicate request.
