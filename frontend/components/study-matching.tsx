"use client";

import { useId, useState } from "react";
import type { ContentPayload } from "../lib/generated/contracts";

type Matching = NonNullable<ContentPayload["matching"]>;

export function StudyMatching({ matching }: { matching: Matching }) {
  const id = useId();
  const [answers, setAnswers] = useState<number[]>(() => matching.pairs.map(() => -1));
  const [checked, setChecked] = useState(false);
  const score = answers.filter((answer, index) => answer === index).length;
  const options = matching.pairs.map((pair, index) => ({ text: pair.right, index })).reverse();
  return <section className="study-quiz" aria-label="Matching activity">
    <p className="chapter-label">Review the passage</p><h2>Make the connections.</h2>
    <p>{matching.prompt}</p>
    {matching.pairs.map((pair, index) => <div key={index}>
      <label htmlFor={`${id}-${index}`}>{pair.left}</label>
      <select id={`${id}-${index}`} value={answers[index]} disabled={checked} onChange={event => {
        const answer = Number(event.target.value);
        setAnswers(current => current.map((value, position) => position === index ? answer : value === answer ? -1 : value));
      }}>
        <option value={-1}>Choose a match</option>
        {options.map(option => <option key={option.index} value={option.index}>{option.text}</option>)}
      </select>
    </div>)}
    <button type="button" disabled={checked || answers.includes(-1)} onClick={() => setChecked(true)}>Check matches</button>
    {checked && <p role="status"><strong>{score} of {matching.pairs.length} matched.</strong> {matching.explanation} <span>{matching.reference}</span></p>}
  </section>;
}
