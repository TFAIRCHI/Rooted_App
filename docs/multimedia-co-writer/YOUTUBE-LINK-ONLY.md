# YouTube link-only analysis

Rooted uses Gemini 3.5 Flash to analyze the spoken teaching in eligible public YouTube recordings. Azure continues to run the application and draft studies. Contributors choose the source, confirm they can submit it, and review generated ranges in the official player before approval. The previous timestamped transcript workflow remains available.

## Authorized test environment

The local acceptance stack binds the frontend, API and development identity issuer to loopback addresses. It creates and migrates a disposable PostgreSQL database, runs the application worker, and uses separate seeded contributor/reviewer accounts. The live acceptance uses Google Application Default Credentials for video analysis and Azure CLI identity for study generation. The test accepts a YouTube Data API key supplied to the backend process only for the single approved source. Without it, the browser harness supplies known sample metadata.

The test starts with commercial and privacy decisions for the disposable fixture church. It exercises permission confirmation, link-only job submission, candidate selection, separate review and a member embed. A separate production worker smoke verified Azure managed identity through Google federation, service-account impersonation and a text-only model response. [Cloud preflight](evidence/production-cloud-preflight.json)

## Runtime identity and activation

Use Microsoft Entra and Google Cloud Workload Identity Federation. Configure an Entra application audience for Google token exchange and scope the Google identity provider's attribute condition to the intended tenant and Azure worker identity. Grant that federated identity impersonation of a dedicated Google service account. Give the Google service account scoped permission to invoke the Agent Platform model in the configured project. The worker exchanges an Azure managed identity token for a short-lived Google access token. Keep application service-account keys out of Azure and the repository. [Google Workload Identity Federation](https://cloud.google.com/iam/docs/workload-identity-federation-with-other-clouds)

Configure the API and worker after the applicable migrations and commercial/privacy clearance. The API uses the same provider configuration to identify the eligible engine. The worker uses its managed identity to acquire the access token. Use the runtime setting names in the environment example. The existing YouTube Data API secret must also be bound as `STUDY_YOUTUBE_DATA_API_KEY` on both Container Apps. Keep direct analysis and publication disabled until the intended environment passes validation. [.env.example](../../.env.example)

The following non-secret settings match the verified Azure worker federation.

```dotenv
STUDY_GEMINI_YOUTUBE_PROJECT=rooted-study-application
STUDY_GEMINI_YOUTUBE_LOCATION=global
STUDY_GEMINI_YOUTUBE_FEDERATION_AUDIENCE=//iam.googleapis.com/projects/772349680973/locations/global/workloadIdentityPools/rooted-azure-youtube/providers/rooted-worker
STUDY_GEMINI_YOUTUBE_AZURE_RESOURCE=api://5ea3f4d7-1dee-4e43-85b6-b22e2d908053
STUDY_GEMINI_YOUTUBE_SERVICE_ACCOUNT=rooted-youtube-worker@rooted-study-application.iam.gserviceaccount.com
```

On both Container Apps, the environment mapping is `STUDY_YOUTUBE_DATA_API_KEY=secretref:youtube-data-api-key`. Keep the worker's current system-assigned identity when deploying a new revision. Recheck federation before moving the worker to a different Container App or managed identity.

Production uses the platform-wide decision. Set `STUDY_VIDEO_PLATFORM_APPROVAL=2026-12-02.1` on API and worker to apply it across all church workspaces. **Church Settings → Integrations** displays that decision. Contributors attest to submission rights for each recording. Environments without the platform setting can still exercise the existing church-specific control path. [Approval record](PLATFORM-APPROVAL.md)

## Operating limits

The public-video path is capped at 45 minutes, with a separate default limit of three new direct analyses per church per day. The analysis is stored in a short-lived, tenant- and contributor-scoped cache and the worker rechecks public playback eligibility before submitting. A model suggestion is still advisory, including when the model marks its proposed range contextually complete.

The 28.5-minute adapter smoke used 156,398 input and 1,285 output tokens, approximately USD 0.25 at the published Gemini 3.5 Flash global standard rates. Actual cost varies with source duration, provider resolution, retry and pricing. [Google AI pricing](https://cloud.google.com/gemini-enterprise-agent-platform/generative-ai/pricing)
