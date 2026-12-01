import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StudyAudio } from "./study-audio";

beforeEach(()=>{
  vi.spyOn(HTMLMediaElement.prototype,"pause").mockImplementation(()=>{});
  vi.spyOn(HTMLMediaElement.prototype,"load").mockImplementation(()=>{});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("uses published Azure audio without autoplay or browser speech and stops on navigation",()=>{
  const view=render(<StudyAudio studyId="one" audioUrl="/api/v1/public/churches/grace/studies/one/audio" />);
  const player=screen.getByLabelText("Study narration") as HTMLAudioElement;
  expect(player).toHaveAttribute("preload","none");
  expect(player).toHaveAttribute("controls");
  expect(player).not.toHaveAttribute("autoplay");
  expect(player.src).toContain("/studies/one/audio");
  fireEvent.error(player);
  expect(screen.getByRole("status")).toHaveTextContent("temporarily unavailable");
  fireEvent.playing(player);
  expect(screen.getByRole("status")).toHaveTextContent("Press play");
  fireEvent.click(screen.getByRole("button",{name:"Stop"}));
  expect(player.pause).toHaveBeenCalled();
  view.unmount();
  expect(player).not.toHaveAttribute("src");
});
it("does not synthesize previews or unsupported unpublished studies",()=>{
  render(<StudyAudio studyId="draft" />);
  expect(screen.queryByLabelText("Study narration")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("available on the published study");
});

it("loads and resumes persistent audio only when the reader chooses Play", () => {
  const url = "/api/v1/public/churches/grace/studies/one/audio";
  const key = "rooted:audio-position:public:church-a:one";
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  localStorage.setItem(key, "32");

  const view = render(<StudyAudio studyId="one" audioUrl={url} storageId="church-a:one" />);
  const player = screen.getByLabelText("Study narration") as HTMLAudioElement;
  expect(player).toHaveAttribute("preload", "none");
  expect(player).not.toHaveAttribute("src");
  expect(play).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Resume audio" }));
  expect(player).toHaveAttribute("src", url);
  expect(play).toHaveBeenCalledOnce();

  Object.defineProperties(player, {
    duration: { value: 120 },
    readyState: { value: HTMLMediaElement.HAVE_METADATA },
  });
  fireEvent.loadedMetadata(player);
  expect(player.currentTime).toBe(32);
  fireEvent.playing(player);

  fireEvent.click(screen.getByRole("button", { name: "Back 15s" }));
  expect(player.currentTime).toBe(17);
  fireEvent.change(screen.getByRole("slider", { name: "Audio position" }), { target: { value: "44" } });
  expect(player.currentTime).toBe(44);
  fireEvent.change(screen.getByRole("combobox", { name: "Narration speed" }), { target: { value: "1.5" } });
  expect(player.playbackRate).toBe(1.5);

  fireEvent(window, new Event("pagehide"));
  expect(player.pause).toHaveBeenCalled();
  expect(player).not.toHaveAttribute("src");
  expect(localStorage.getItem(key)).toBe("44");
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(player).not.toHaveAttribute("src");
  expect(play).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Resume audio" })).toBeEnabled();

  view.unmount();
  localStorage.removeItem(key);
});
