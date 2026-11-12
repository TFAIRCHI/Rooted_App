# Study Co-Writer orchestration research — 2026-11-09

**Status:** research for review. No application code, migrations, cloud resources, deployments, or tests were changed or run in this pass. This folder responds to `PromptDoc/Study_CoWriter_MultiAgent_Codex_Master_Prompt.txt`, with the user's instruction to stop before implementation.

The recommended direction is an in-process TypeScript manager built on the existing Fastify, PostgreSQL, worker, Zod, revision, and approval patterns. Eight specialists are logical roles selected per task; they do not imply eight models or services. The existing durable study workflow should be extended, with migration and compatibility tests, instead of creating a second queue. All model and cloud choices remain contingent on account-specific verification.

| Document | Decision covered |
|---|---|
| [00 — Inventory](00_current_system_inventory.md) | Repository and deployment evidence |
| [01 — Magentic assessment](01_magentic_pattern_assessment.md) | Framework comparison and choice |
| [02 — Architecture](02_target_architecture.md) | Manager, task graph, lifecycle diagrams |
| [03 — Contracts](03_agent_and_tool_contracts.md) | Specialist and typed tool boundaries |
| [04 — Knowledge](04_shared_context_and_knowledge.md) | Context, provenance, retrieval |
| [05 — Resources](05_resource_reuse_and_gap_analysis.md) | Reuse matrix, cloud verification |
| [06 — Security](06_security_authorization_and_approvals.md) | Permissions and approval gates |
| [07 — UX](07_ui_ux_workflows.md) | Co-Writer flows and wireframes |
| [08 — Models and cost](08_model_selection_and_cost_analysis.md) | Routing, scenarios, price checks |
| [09 — Evaluation](09_test_and_evaluation_strategy.md) | Tests and quality gates |
| [10 — Roadmap](10_phased_implementation_plan.md) | Delivery order and rollback |
| [11 — Decisions](11_decision_log.md) | Decisions and open choices |
| [12 — Tracker](12_execution_tracker.md) | Research evidence and unrun gates |

## Source discipline

Repository references are relative to the project root. A repository file proves source code or a historical deployment report exists; it does not prove the current Azure account state. Public product documentation was checked on 2026-11-09 and should be checked again before provisioning or rollout. Earlier research in [`../model-selection-costs-and-routing.md`](../model-selection-costs-and-routing.md) has a dated 2026-10-22 public Azure meter snapshot; its rates are not a current subscription quote.
