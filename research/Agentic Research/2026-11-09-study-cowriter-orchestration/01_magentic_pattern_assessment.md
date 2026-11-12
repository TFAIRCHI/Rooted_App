# 01 — Magentic pattern and implementation choice

The [current Microsoft Agent Framework Magentic guide](https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/magentic/) describes a manager that plans, selects specialists, shares progress, and replans within max-round, stall and reset limits. It also warns that performance outside the original Magentic-One design is untested. Microsoft's [FAQ](https://learn.microsoft.com/en-us/agent-framework/support/faq) lists .NET and Python support, so adopting it here would add a language/runtime boundary. The prompt's older [Semantic Kernel page](https://learn.microsoft.com/en-us/semantic-kernel/frameworks/agent/agent-orchestration/magentic) describes an experimental surface. These sources support borrowing the pattern, not a required SDK migration.

| Option | Fit | Migration/operation cost | Decision |
|---|---|---|---|
| Microsoft Agent Framework Magentic | Strong conceptual match; .NET/Python SDK | New service/language, deployment and database integration, experimental Magentic API | Do not adopt for first build. Revisit only if measured feature/quality gain justifies service split. |
| LangGraph JS | Graphs, checkpoints and human interrupts in TypeScript; [official guide](https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph) | Another state/checkpoint abstraction alongside existing `study_workflows` and job schema; must still implement domain authorization | Plausible later choice if manager complexity exceeds local code. |
| Lightweight TypeScript manager | Reuses existing APIs, Zod schemas, PostgreSQL jobs and revision rules | Own planning/replan logic, observability and tests | **Recommended** for bounded feature scope. |

The manager should produce a typed task graph, invoke only needed specialists, persist a shared work record, and cap rounds, calls, tokens, wall time and spend. Deterministic code should perform authorization, write operations, verification and approval gating. Parallelize independent read/research work and staged artifact generation; serialize writes to the same aggregate revision.

**Reconsideration trigger:** if pilot tasks repeatedly need complex nested branching, cross-run pause/resume semantics or checkpoint migrations that become harder to maintain than a framework, benchmark LangGraph JS against the current queue on the same test corpus. Avoid treating a model's free-form transcript as the task state.
