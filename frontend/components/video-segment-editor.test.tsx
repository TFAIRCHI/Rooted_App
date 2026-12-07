import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { VideoSource } from "../lib/video-sources";
import { candidateBlock, VideoSegmentEditor, VideoSegmentReview } from "./video-segment-editor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const source: VideoSource = {
  id: "source-one", studyId: "study-one", role: "primary", videoId: "AAAAAAAAAAA",
  url: "https://www.youtube.com/watch?v=AAAAAAAAAAA", title: "Abiding in Christ", channel: "Grace Church",
  durationSeconds: 600, thumbnailUrl: null, status: "ready", message: null, playbackAvailable: true, jobId: "job-one",
  analysis: {
    summary: "The sermon describes dependence on Christ.",
    themes: ["Abiding"],
    candidates: [{
      id: "candidate-one", startSeconds: 30, endSeconds: 90,
      title: "Dependence on Christ", summary: "The speaker describes the branches' dependence on the vine.",
      rationale: "The excerpt explains the image used in John 15.",
      spokenScriptureReferences: ["John 15:5"], inferredScriptureReferences: ["John 15:4"],
      contextFlags: ["Preview the transition from the preceding illustration."],
    }],
  },
};

it("rejects invalid manual ranges and saves valid ranges for review", () => {
  const onSave = vi.fn();
  render(<VideoSegmentEditor sources={[source]} disabled={false} onSave={onSave} />);
  fireEvent.change(screen.getByLabelText("Video source"), { target: { value: source.id } });
  fireEvent.change(screen.getByLabelText("Display title"), { target: { value: "Read John 15" } });
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: "10:01" } });
  fireEvent.click(screen.getByRole("button", { name: "Add video segment" }));
  expect(screen.getByRole("alert")).toHaveTextContent("inside the verified video duration");
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "0:32" } });
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: "1:22" } });
  fireEvent.click(screen.getByRole("button", { name: "Add video segment" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    type: "video_segment", title: "Read John 15",
    video: { sourceId: source.id, videoId: source.videoId, durationSeconds: 600, startSeconds: 32, endSeconds: 82, reviewStatus: "pending" },
  }), undefined);
});

it("clears approval and candidate provenance when an approved range changes", () => {
  const onSave = vi.fn();
  const block = candidateBlock(source, source.analysis!.candidates[0], "block-one")!;
  block.video.reviewStatus = "approved";
  render(<VideoSegmentEditor sources={[source]} block={block} disabled={false} onSave={onSave} />);
  expect(screen.getByText(/Review with care/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: "1:40" } });
  expect(screen.queryByText(/Review with care/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  const [saved, decision] = onSave.mock.calls[0];
  expect(saved.video).toMatchObject({ endSeconds: 100, reviewStatus: "pending" });
  expect(saved.video).not.toHaveProperty("candidateId");
  expect(decision).toBeUndefined();
});

it("requires an explicit human decision to approve existing evidence", () => {
  const onSave = vi.fn();
  const block = candidateBlock(source, source.analysis!.candidates[0], "block-one")!;
  render(<VideoSegmentEditor sources={[source]} block={block} disabled={false} onSave={onSave} />);
  const approve = screen.getByRole("button", { name: "Approve segment" });
  expect(approve).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /I previewed/ }));
  fireEvent.click(approve);
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    video: expect.objectContaining({ candidateId: "candidate-one", reviewStatus: "approved" }),
  }), "approved");
});

it("tracks unsaved edits and restores the reviewed range when they are discarded", () => {
  const onSave = vi.fn();
  const onPendingChange = vi.fn();
  const block = candidateBlock(source, source.analysis!.candidates[0], "block-one")!;
  block.video.reviewStatus = "approved";
  render(<VideoSegmentEditor sources={[source]} block={block} disabled={false} onSave={onSave} onPendingChange={onPendingChange} />);
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "0:40" } });
  expect(onPendingChange).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(screen.getByLabelText("Start time")).toHaveValue("0:30");
  expect(screen.getByRole("status")).toHaveTextContent("Approved");
  expect(onPendingChange).toHaveBeenLastCalledWith(false);
  expect(onSave).not.toHaveBeenCalled();
});

it("shows the saved reviewer range and contextual flags before opening the player", () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(260);
  const block = candidateBlock(source, source.analysis!.candidates[0], "block-one")!;
  block.video.reviewStatus = "approved";
  render(<VideoSegmentReview block={block} />);
  const summary = screen.getByText("Dependence on Christ");
  const details = summary.closest("details")!;
  expect(screen.getByText("0:30–1:30 · Contributor approved")).toBeVisible();
  expect(screen.queryByTitle("YouTube video: Dependence on Christ")).toBeNull();
  details.open = true;
  fireEvent(details, new Event("toggle"));
  expect(screen.getByText(/Review with care/)).toBeVisible();
  expect(screen.getByTitle("YouTube video: Dependence on Christ")).toHaveAttribute("src", expect.stringContaining("start=30&end=90"));
});
