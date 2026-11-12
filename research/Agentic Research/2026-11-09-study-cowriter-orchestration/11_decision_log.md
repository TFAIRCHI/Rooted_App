# 11 — Decision log

| ID | Decision for review | Evidence and reason | Revisit when |
|---|---|---|---|
| D01 | Extend current TypeScript/PostgreSQL workflow rather than introducing Agent Framework service | Existing worker, jobs, API, domain operations; Microsoft SDK is .NET/Python. | Graph complexity or reliability evidence favors framework. |
| D02 | Specialists are logical roles selected per task | Eight models would increase cost and deployment complexity without demonstrated gain. | Evaluation identifies role-specific model need. |
| D03 | Existing domain services own writes and approval | Revision, schedule, RLS and publish guards are already implemented. | A specific domain operation cannot meet contract. |
| D04 | Start retrieval with scoped SQL and verified KJV path | Small known sources; embeddings benefit unmeasured. | Search recall misses approved threshold. |
| D05 | Start status delivery with polling | Existing REST patterns and persisted workflow rows. | Latency or load measurements justify events. |
| D06 | Keep one active worker per church initially | Current unique running-job index; prevents conflicting writes. | Proven locking and throughput require higher concurrency. |
| D07 | No assumed new Azure resource or model deployment | Repo handoffs report resources but live state/quota unknown. | Portal inventory and price/quality evidence are captured. |
| D08 | Treat model output as proposed, typed data | Current draft/adoption and approval rules; hallucination and prompt-injection risk. | Never for direct authorization or SQL. |
| D09 (2026-11-11) | User selected `gpt-image-2` for study image generation/editing | Foundry catalog showed text-to-image, image-to-image and inpainting. User reported no existing East US 2 resource. The current East US project has only `gpt-5.6-luna`; the catalog availability panel showed `gpt-image-2` Global Standard in East US 2, not East US. | Verify actual East US 2 resource/deployment, quota, price, data processing policy and storage before activation. |
| D10 (2026-11-11) | User accepts Global Standard processing for study image work | Explicit owner answer after disclosure that prompts and uploaded images may be processed outside the US. | Revisit if church policy changes. |
| D11 (2026-11-11) | Use the new East US 2 `gpt-image-2` deployment for images | Owner Portal screenshot shows `proj-rooted-study-image-ai`, `gpt-image-2` version `2026-04-21`, GlobalStandard, Succeeded, with a 2 requests/minute limit. | Revalidate on automatic version upgrade or measured demand. |
| D12 (2026-11-11) | Use dedicated Blob storage in Central US for study image bytes | Owner created `rootedstudyimages` in `rooted_study_app`; Portal overview shows Succeeded, StorageV2, Standard/LRS, Hot, key and anonymous access disabled, and selected-network scope. The accepted runtime record places the active API, worker and PostgreSQL in Central US. Keep metadata in existing PostgreSQL. | Create private container, grant managed-identity access, wire and test app. |

## Open owner decisions after research review

1. Confirm which current Azure deployment/revisions and quotas are active, using the established Portal-only operational process. This affects final profile mappings, not the initial local contract design.
2. Supply or identify an approved doctrinal profile and Bible translation/licensing policy. Until then, theology flags disputed points and avoids unlicensed quotations.
3. Quiz and matching activities are implemented locally; assess real model output and editorial review before production.
4. Confirm image rights policy. The East US 2 Foundry resource and deployment and Central US Storage Account now exist; container, permissions and app wiring remain.

These are recorded as decisions for the next implementation stage, not requests to create or pay for resources now.
