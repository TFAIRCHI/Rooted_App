import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudyQuiz } from "./study-quiz";

const quiz={type:"multiple_choice" as const,prompt:"What did Peter say Jesus has?",choices:["The words of eternal life","A place to hide","A new boat"],correctIndex:0,explanation:"Peter points to Jesus' words as the source of eternal life.",reference:"John 6:68"};

describe("study review quiz",()=>{
  it("requires a choice and explains the scored answer",()=>{
    render(<StudyQuiz quiz={quiz} />);
    const check=screen.getByRole("button",{name:"Check answer"});expect(check).toBeDisabled();
    fireEvent.click(screen.getByLabelText("A place to hide"));fireEvent.click(check);
    expect(screen.getByRole("status")).toHaveTextContent("Review the passage");
    expect(screen.getByRole("status")).toHaveTextContent("John 6:68");
    expect(check).toBeDisabled();
  });
});
