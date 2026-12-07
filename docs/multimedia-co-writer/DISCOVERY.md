# Multimedia Co-Writer discovery and release constraints

## Repository and runtime

- Next.js App Router and React implement the Co-Writer, contributor Study Studio, review screens, draft reader preview and published member reader. The Next app proxies the Fastify API. Keep the existing studio layout, block reorder controls and reader.
- Fastify, Zod and PostgreSQL implement tenant-scoped commands, editorial capabilities, idempotency, and immutable, hash-bound revisions. Contributor authority is established per aggregate. The same approval and publication paths handle manual delivery, timed delivery and Co-Writer proposals.
- The application already has an ordered modular study block payload and a contract generator. Video ranges belong there. Tenant-scoped video source and job records hold metadata and analysis outside the revision. The reader needs only an approved video identifier and range.
- The guided workflow generates plans and drafts asynchronously and runs a theological review step with the existing church profile. Manager tools and block editing provide targeted mutations. Multimedia inputs can be attached to the workflow and clip proposals can reuse its revision checks.
- Azure CLI read-only inspection confirmed a Central US Container Apps frontend, private API, existing worker with minimum one replica, migration job and PostgreSQL, plus registry, logging and an existing Azure AI resource. An older frontend shares the production resource group. No distinct authorized cloud preview stack was identified. Local PostgreSQL is available.
- Keep source processing on existing compute and PostgreSQL. Both analysis paths reuse those resources. URL-only adds metered Gemini inference and federated identity configuration, without a queue service, storage bucket, or vector index.

## Provider decision

| Approach | Decision |
| --- | --- |
| YouTube Data API and official IFrame Player | Use metadata from the official video resource to verify source eligibility and duration. The privacy-enhanced player uses selected whole-second ranges. Official seeking may start at a nearby keyframe. |
| Contributor-supplied timestamped transcript and existing Azure AI | Implement as an optional analysis path. Transcript cue IDs supply temporal evidence. This path can reason about speech represented in the supplied transcript and has no visual evidence. The contributor must have rights to submit and process the transcript and should check playback against it. |
| YouTube caption download API | Requires OAuth and permission to edit the actual video. An API key or a public video URL does not authorize a caption download. A channel owner can supply an authorized export through the transcript workflow. |
| Gemini Developer API | Direct YouTube URLs are preview. The current Developer API terms restrict use in apps directed toward or likely to be accessed by people under 18. Public URL support and preview pricing do not establish production eligibility. |
| Gemini Enterprise Agent Platform | Selected for URL-only analysis. One eligible YouTube URL per request, with genuine audiovisual analysis confirmed on Gemini 3.5 Flash. YouTube input is documented as Preview. Test rights and project entitlement were confirmed. Production remains gated on intended processing and contractual protections. |
| Azure AI Video Indexer | Does not accept a YouTube streaming URL. Direct-file ingestion would require a separately authorized media workflow outside this initiative. |

For long sources, use bounded groups of timestamped cues and preserve cue-linked candidates for reuse. Restrict analysis to its tenant and retain only the required result and provenance for a bounded period. Use existing job telemetry and provider credentials. Cloud data residency and abuse-monitoring settings require confirmation on the exact Azure deployment before confidential content is submitted.

### Capacity and cost

YouTube lists video metadata at one quota unit per video-list request. Ten new or refreshed videos a day would use roughly 300 units per 30-day month, excluding retries. Authorized caption download, if added later, is 200 units per operation. Player traffic goes to YouTube from the browser.

The existing Azure model is GPT-5.6 Luna Global Standard. Microsoft's list rate for short context is USD 0.20 per million input tokens and USD 1.20 per million output tokens. For illustrative 30 / 60 / 90 minute studies, budget 10k / 20k / 30k input tokens including cue markup and prompts, and 2k / 4k / 6k output. That yields approximately USD 0.0044 / 0.0088 / 0.0132 per analysis, USD 0.88 for 100 hour-long recordings and USD 8.80 for 1,000. These are modeled amounts before retries, taxes, and the account's actual rates. Candidate retrieval has no full-transcript inference cost. Study generation and study-specific review still incur model usage. The final controlled sample used 509 input and 243 output tokens.

Global Standard may process input in any supported Azure geography. Confirm the active subscription's data handling, retention and residency requirements before processing private church transcripts. [Microsoft's GPT-5.6 pricing](https://azure.microsoft.com/en-us/blog/gpt-5-6-now-available-in-microsoft-foundry/) · [Azure deployment types and geography](https://learn.microsoft.com/en-us/azure/ai-services/openai/how-to/deployment-types)

At the current Google list rate and the observed use of the 28.5-minute recording, budget roughly USD 0.25 per new URL analysis, USD 25 for 100 similar recordings and USD 250 for 1,000, before retries, taxes, and separate Azure drafting costs. The 45-minute ceiling is based on documented audio/video capacity. Cached analysis can be reused within tenant and rights limits. [Measured use and pricing](YOUTUBE-LINK-ONLY.md)

### Commercial release checks

- Keep publish and member playback disabled until commercial review signs off. Review whether paid church subscriptions, church-specific authentication or group access create prohibited gates to embedded videos. Keep existing YouTube controls, advertising, branding and links. Do not reward viewing or require it for completing the study.
- Review the privacy notice, player data disclosures and treatment of child-directed surfaces. Privacy-enhanced mode limits what the player uses but does not remove the need for an audience and privacy review.
- Require processing rights for any submitted recording or caption file. Use the official YouTube metadata endpoint for eligibility and the approved analysis interface for teaching. Refresh or delete API metadata inside its retention limit. Keep media files, raw provider results, HTML embeds and transcript evidence out of public payloads.
- For URL-only analysis, the Google Cloud Preview terms address personal and regulated data, including recordings that identify congregants or minors. The platform owner recorded approval for all churches. Contributors confirm the rights to submit each recording. [Approval record](PLATFORM-APPROVAL.md) · [Google Cloud Preview terms](https://cloud.google.com/terms/service-terms)

Official references · [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies/) · [Video metadata](https://developers.google.com/youtube/v3/docs/videos/list) · [Caption permissions](https://developers.google.com/youtube/data/reference/rest/v3/captions/download) · [Player parameters](https://developers.google.com/youtube/player_parameters) · [IFrame API](https://developers.google.com/youtube/iframe_api_reference) · [Gemini URL support](https://ai.google.dev/gemini-api/docs/video-understanding#youtube) · [Gemini Developer API terms](https://ai.google.dev/gemini-api/terms) · [Google Cloud video understanding](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/video-understanding) · [Azure AI Video Indexer](https://learn.microsoft.com/en-us/azure/azure-video-indexer/video-indexer-get-started) · [Azure model pricing](https://azure.microsoft.com/en-us/pricing/details/azure-openai/)
