import type { WorkflowSummary } from "../../backend/contracts/study-workflow";

type Plan = NonNullable<WorkflowSummary["managerPlan"]>;
type Ledger = NonNullable<WorkflowSummary["managerLedger"]>;

export function CowriterManagerStatus({ plan, ledger, targetHref, awaitingAdoption = false }: {
  plan: Plan;
  ledger?: Ledger;
  targetHref?: (targetId: string | null, taskId: string) => string | undefined;
  awaitingAdoption?: boolean;
}) {
  const completed = ledger?.synthesis?.completed ?? ledger?.completed ?? [];
  const failed = ledger?.synthesis?.failed ?? ledger?.failed?.map(item => item.taskId) ?? [];
  const canceled = ledger?.synthesis?.canceled ?? ledger?.canceled ?? [];
  const terminal = new Set([...completed, ...failed, ...canceled]);
  const pending = ledger?.synthesis?.pending ?? plan.tasks.map(task => task.id).filter(id => !terminal.has(id));
  const status = ledger?.synthesis?.status ?? (pending.length ? "pending" : failed.length ? "partially_completed" : canceled.length ? "canceled" : "completed");
  return <section className="cowriter-manager-status" aria-label="Co-Writer specialist plan" aria-live="polite">
    <h3>Co-Writer specialist plan</h3>
    <p>{plan.desiredEndState}</p>
    <p><strong>{completed.length} of {plan.tasks.length} verified</strong> · {pending.length} pending · {failed.length} need attention · {canceled.length} canceled</p>
    <p className="fine">Overall status: {status.replaceAll("_", " ")}</p>
    <ol>{plan.tasks.map(task => {
      const failure = ledger?.failed?.find(item => item.taskId === task.id);
      const hasArtifact = ledger?.artifacts?.some(item => item.taskId === task.id);
      const state = completed.includes(task.id) ? "Verified" : canceled.includes(task.id) ? "Canceled" : failure ? `Needs attention: ${failure.code.replaceAll("_", " ")}` : awaitingAdoption && task.action === "revise_study" ? "Awaiting your adoption" : task.action === "review_theology" && hasArtifact ? "Awaiting pastoral review" : task.action === "generate_image" && hasArtifact ? "Processing private image" : task.dependsOn.every(id => completed.includes(id)) ? "Ready" : "Waiting on dependencies";
      const href = targetHref?.(task.targetId, task.id);
      return <li key={task.id}><span>{task.action.replaceAll("_", " ")} · {state}</span>{href && <> · <a href={href}>Open study</a></>}</li>;
    })}</ol>
    {plan.assumptions.length > 0 && <details><summary>Planning assumptions</summary><ul>{plan.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul></details>}
  </section>;
}
