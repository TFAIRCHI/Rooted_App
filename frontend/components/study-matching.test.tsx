import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { StudyMatching } from "./study-matching";

const matching={type:"matching" as const,prompt:"Match each statement to the passage detail.",pairs:[{left:"Peter's answer",right:"Words of eternal life"},{left:"The speaker",right:"Jesus"},{left:"The setting",right:"A difficult teaching"}],explanation:"Review John 6:68 in its surrounding passage.",reference:"John 6:68"};

it("scores one-to-one passage matches after all choices are made",()=>{
  render(<StudyMatching matching={matching} />);
  const check=screen.getByRole("button",{name:"Check matches"});expect(check).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Peter's answer"),{target:{value:"0"}});
  fireEvent.change(screen.getByLabelText("The speaker"),{target:{value:"0"}});
  expect(screen.getByLabelText("Peter's answer")).toHaveValue("-1");
  fireEvent.change(screen.getByLabelText("Peter's answer"),{target:{value:"0"}});
  fireEvent.change(screen.getByLabelText("The speaker"),{target:{value:"1"}});
  fireEvent.change(screen.getByLabelText("The setting"),{target:{value:"2"}});
  expect(check).toBeEnabled();fireEvent.click(check);
  expect(screen.getByRole("status")).toHaveTextContent("3 of 3 matched");
  expect(screen.getByRole("status")).toHaveTextContent("John 6:68");
  expect(check).toBeDisabled();
});
