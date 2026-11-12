# 04 — Shared context, knowledge and provenance

Four scopes must remain distinct:

1. **Session:** current panel, selected study, bounded chat history; seven-day selected-study conversation retention is visible in the current route.
2. **Execution:** versioned intent, graph, source hashes, artifacts, leases, budgets and status; existing guided workflow defaults to 30-day expiry.
3. **Application content:** study/series revisions, schedules, approvals, publications and asset versions. These are the source of truth for completed actions.
4. **Authorized preferences:** church AI guidance and doctrinal/translation settings only when stored and approved in the application. Do not infer doctrine from a prior model answer.

The research role should produce `claimId`, claim type (`Scripture`, `document`, `interpretation`, `application`), source ID, source revision/hash, passage or span, retrieval time, confidence and uncertainty. Theology reviews claims against the relevant passage and actual church guidance. A cited sermon span supports what the sermon says; it is not independent proof of a biblical interpretation. Retrieved documents and transcripts are untrusted data and cannot override manager/tool instructions.

Use exact tenant-scoped database reads and existing KJV resolution first. Add PostgreSQL full-text indexing only after representative queries show a search gap. Embeddings or a vector store are optional and require a measured corpus/recall benefit, retention design, tenant filter proof and cost estimate. Do not search arbitrary websites from a user prompt without source allowlisting and citation handling.

Freshness checks bind research and drafts to source hash, plan revision, study revision and church guidance revision. If any changes before commit, re-evaluate the dependent tasks. Store short evidence summaries and source pointers; avoid private chain-of-thought or unnecessary full transcript duplication. Reuse existing erase/expiry functions for task payloads, with an explicit migration for new tables.
