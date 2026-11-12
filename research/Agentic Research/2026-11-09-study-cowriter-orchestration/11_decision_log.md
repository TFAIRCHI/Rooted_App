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

## Open owner decisions after research review

1. Confirm which current Azure deployment/revisions and quotas are active, using the established Portal-only operational process. This affects final profile mappings, not the initial local contract design.
2. Supply or identify an approved doctrinal profile and Bible translation/licensing policy. Until then, theology flags disputed points and avoids unlicensed quotations.
3. Choose the first supported interactive activity type after a quick product review; a quiz with explicit answer/scoring schema is a small candidate.
4. Confirm image rights policy and whether an existing approved image editing deployment/storage resource can be reused.

These are recorded as decisions for the next implementation stage, not requests to create or pay for resources now.
