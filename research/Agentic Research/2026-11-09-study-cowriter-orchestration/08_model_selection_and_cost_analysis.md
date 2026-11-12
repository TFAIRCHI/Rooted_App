# 08 — Model selection, routing and cost

Do not assign one model to each specialist. Define configuration profiles `routine_drafting`, `advanced_reasoning`, `image_generation`, `image_editing`; add `retrieval_embedding` only if search evaluation warrants it. The current `cowriterConfig` hard-codes `gpt-5.6-luna`; replace that with a validated deployment map during implementation, without assuming the mapped deployment exists in production. Route ordinary work to the verified routine profile. Escalate difficult synthesis only when a quality rule or human request warrants it. Deterministic code handles authorization, dates, persistence and approval.

| Profile | Current mapping | Decision gate |
|---|---|---|
| Routine drafting | Code names `gpt-5.6-luna`; active cloud deployment unverified here | Confirm current deployment, API behavior, rate and evaluation score. |
| Advanced reasoning | Unverified | Benchmark theological/context conflicts; use existing compatible deployment if possible. |
| Image generation/editing | Unverified | Confirm both operations, region, quota, rights workflow and storage before enabling. [Azure image edit API](https://learn.microsoft.com/en-us/azure/foundry/reference/rest/images-create-image-edit-multipart-images-create-image-edit-json) documents the operation, not this account's access. |
| Embeddings | No verified deployment | Defer until full-text baseline misses target recall. |

The 2026-10-22 [saved public Azure meter snapshot](../azure-model-prices-2026-10-22.json) and [earlier analysis](../model-selection-costs-and-routing.md) are historical evidence, not a November price verification or account quote. Before setting a spend cap, retrieve exact current meters by region, deployment type, context band and cache policy from the [Azure Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices), then compare with the Portal subscription terms. Verify actual model availability and quota separately; a retail meter does not prove deployment access.

## Forecast method

Let `I` be uncached input tokens/task, `O` billable output/reasoning tokens/task, `R_i` and `R_o` the verified USD per million rates, `N` tasks/month, and `e` the fraction escalated to the advanced profile. Text cost is `N × [(1-e)×(I×R_i+O×R_o)/1e6 + e×(I×A_i+O×A_o)/1e6]`. Add measured cache writes/reads, retries, image edits/generations, storage, worker/DB, monitoring and taxes separately.

| Scenario | Assumed monthly tasks | Assumed tokens per task | Escalation | Image calls | Formula input, not a quote |
|---|---:|---:|---:|---:|---|
| Small pilot | 100 | 12k input, 2k output | 5% | 10 | Apply verified rates, then +20% retry reserve. |
| Growing use | 1,000 | 12k input, 2k output | 10% | 100 | Check monthly cap and peak TPM/RPM. |
| Heavy use | 10,000 | 20k input, 4k output | 20% | 1,000 | Assess cache, concurrency, DB/worker and image quotas. |

These counts are planning assumptions, not measured traffic. A worked example using the **dated** snapshot's Luna `$0.10/M` input and `$0.50/M` output yields `(12,000×0.10 + 2,000×0.50)/1,000,000 = $0.0022` per routine text call, or `$0.22` for 100 such calls, excluding all other costs. Recalculate before a release; never present that example as current Azure pricing. Record per-task actual usage, profile, provider response ID, estimated cost, retry count and cap decision. The `$95` resource-group budget reported in `deploy/azure/README.md` is an alert budget, not a spend stop.
