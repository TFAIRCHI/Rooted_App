"use client";

import { useState } from "react";
import type { ContentPayload } from "../lib/generated/contracts";

type Quiz = NonNullable<ContentPayload["quiz"]>;

export function StudyQuiz({ quiz }: { quiz: Quiz }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selected === quiz.correctIndex;
  return <section className="study-quiz" aria-label="Review quiz">
    <p className="chapter-label">Review the passage</p><h2>Check what you noticed.</h2>
    <fieldset disabled={checked}><legend>{quiz.prompt}</legend>{quiz.choices.map((choice,index)=><label key={index}><input type="radio" name="study-quiz-choice" checked={selected===index} onChange={()=>setSelected(index)} />{choice}</label>)}</fieldset>
    <button type="button" disabled={selected===null||checked} onClick={()=>setChecked(true)}>Check answer</button>
    {checked&&<p role="status"><strong>{correct?"That’s right.":"Review the passage and try again next time."}</strong> {quiz.explanation} <span>{quiz.reference}</span></p>}
  </section>;
}
