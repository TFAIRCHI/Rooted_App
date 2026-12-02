import { cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useVideoSources, type VideoSource, type VideoSourceController } from "../lib/video-sources";
import { VideoSourcePanel } from "./video-source-panel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const source: VideoSource = {
  id: "video-source",
  studyId: "study",
  videoId: "AAAAAAAAAAA",
  role: "primary",
  url: "https://www.youtube.com/watch?v=AAAAAAAAAAA",
  title: "Abiding in Christ",
  channel: "Grace Church",
  durationSeconds: 600,
  thumbnailUrl: null,
  status: "available",
  message: null,
  playbackAvailable: true,
  youtubeAnalysisEligible: true,
  analysis: null,
  jobId: null,
};

function controller(overrides: Partial<VideoSourceController> = {}): VideoSourceController {
  return {
    enabled: true,
    metadataConfigured: true,
    transcriptAnalysisEnabled: true,
    youtubeAnalysisEnabled: true,
    youtubeAnalysisRequiresApproval: false,
    items: [source],
    error: "",
    mutate: vi.fn<VideoSourceController["mutate"]>().mockResolvedValue(source),
    reload: vi.fn(),
    ...overrides,
  };
}

it("submits an eligible YouTube source for analysis with only rights confirmation", async () => {
  const actions = controller();
  render(<VideoSourcePanel controller={actions} csrf="csrf" open />);
  screen.getByText("Analyze from YouTube").closest("details")!.open = true;
  const analyze = screen.getByRole("button", { name: "Analyze video" });
  expect(analyze).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "I have permission to submit this video for AI analysis." }));
  fireEvent.click(analyze);
  await waitFor(() => expect(actions.mutate).toHaveBeenCalledOnce());
  expect(actions.mutate).toHaveBeenCalledWith("POST", "csrf", "/video-source/analyze", { mode: "youtube", rightsConfirmed: true });
  await waitFor(() => expect(analyze).toBeDisabled());
});

it("keeps authorized transcripts available for playback sources that cannot be analyzed by link", async () => {
  const actions = controller({ items: [{ ...source, youtubeAnalysisEligible: false }] });
  render(<VideoSourcePanel controller={actions} csrf="csrf" open />);
  expect(screen.queryByText("Analyze from YouTube")).toBeNull();
  screen.getByText("Analyze an authorized transcript").closest("details")!.open = true;
  const transcript = "WEBVTT\n\n00:00:05.000 --> 00:00:40.000\nWe are called to abide in Christ.";
  fireEvent.change(screen.getByLabelText("Or paste timestamped transcript"), { target: { value: transcript } });
  fireEvent.click(screen.getByRole("checkbox", { name: "I have permission to submit this transcript for AI analysis." }));
  fireEvent.click(screen.getByRole("button", { name: "Analyze transcript" }));
  await waitFor(() => expect(actions.mutate).toHaveBeenCalledWith("POST", "csrf", "/video-source/analyze", { transcript, rightsConfirmed: true }));
});

it("shows the church approval requirement while preserving the optional transcript path", () => {
  render(<VideoSourcePanel controller={controller({ youtubeAnalysisEnabled: false, youtubeAnalysisRequiresApproval: true })} csrf="csrf" open policySettingsHref="/settings/integrations?church=church#study-video-policy" />);
  expect(screen.getByRole("link", { name: "Review video settings" })).toHaveAttribute("href", "/settings/integrations?church=church#study-video-policy");
  expect(screen.getByText("Analyze an authorized transcript")).toBeVisible();
  expect(screen.queryByText("Analyze from YouTube")).toBeNull();
});

it("distinguishes active video analysis and the evidence behind completed findings", () => {
  const analyzingSource: VideoSource = { ...source, status: "analyzing", analysisMode: "youtube" };
  const view = render(<VideoSourcePanel controller={controller({ items: [analyzingSource] })} csrf="csrf" open />);
  expect(screen.getByText("Analyzing video")).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancel analysis" })).toBeEnabled();
  view.rerender(<VideoSourcePanel controller={controller({ items: [{ ...analyzingSource, status: "ready", analysis: { summary: "Teaching about abiding in Christ.", themes: ["Abiding"], candidates: [], provenance: "youtube_gemini" } }] })} csrf="csrf" open />);
  screen.getByText("Analysis findings").closest("details")!.open = true;
  expect(screen.getByText("Analyzed from the YouTube recording")).toBeVisible();
});

it("clears the previous study's sources and capabilities when access to the next study fails", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
    if (String(input).endsWith("studyId=restricted")) {
      return Response.json({ message: "You cannot open this study." }, { status: 403 });
    }
    return Response.json({ enabled: true, metadataConfigured: true, youtubeAnalysisEnabled: true, items: [source] });
  });
  const { result, rerender } = renderHook(({ studyId }) => useVideoSources("church", studyId), {
    initialProps: { studyId: source.studyId! },
  });
  await waitFor(() => expect(result.current.items).toEqual([source]));
  rerender({ studyId: "restricted" });
  await waitFor(() => expect(result.current.error).toBe("You cannot open this study."));
  expect(result.current.items).toEqual([]);
  expect(result.current.youtubeAnalysisEnabled).toBe(false);
});
