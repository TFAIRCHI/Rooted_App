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
