import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CowriterManagerStatus } from "./cowriter-manager-status";

afterEach(cleanup);

const plan = {
  intent: "add_visual", desiredEndState: "Revise the selected study and prepare a private image", assumptions: ["Pastoral review remains required"],
  tasks: [
    { id: "research", action: "read_study", dependsOn: [], targetId: "study-1", date: null },
    { id: "rewrite", action: "revise_study", dependsOn: ["research"], targetId: "study-1", date: null },
    { id: "image", action: "generate_image", dependsOn: ["rewrite"], targetId: "study-1", date: null },
    { id: "attach", action: "attach_image", dependsOn: ["image"], targetId: "study-1", date: null },
  ],
};

it("shows one persisted specialist status model with study deep links", () => {
  render(<CowriterManagerStatus plan={plan} ledger={{
    rounds: 1, stalls: 0, completed: ["research"], failed: [{ taskId: "image", code: "image_task_failed" }], canceled: ["attach"],
    synthesis: { status: "partially_completed", completed: ["research"], failed: ["image"], canceled: ["attach"], pending: ["rewrite"], artifactCount: 1 },
  }} awaitingAdoption targetHref={() => "/studies?slot=slot-1&cowriter=1"} />);
  const region = screen.getByRole("region", { name: "Co-Writer specialist plan" });
  expect(region).toHaveTextContent("1 of 4 verified · 1 pending · 1 need attention · 1 canceled");
  expect(region).toHaveTextContent("revise study · Awaiting your adoption");
  expect(region).toHaveTextContent("generate image · Needs attention: image task failed");
  expect(region).toHaveTextContent("attach image · Canceled");
  expect(screen.getAllByRole("link", { name: "Open study" })[0]).toHaveAttribute("href", "/studies?slot=slot-1&cowriter=1");
});
