export type StudyReference = {
  reference: string;
  verses: { number: number; text: string }[] | null;
};

function Passage({ reference, primary }: { reference: StudyReference; primary?: boolean }) {
  return <details className="study-passage">
    <summary>{reference.reference}{primary && <small> · Primary passage</small>}</summary>
    {reference.verses?.length ? <div className="study-passage-text">
      <p className="study-edition">KJV 1769</p>
      <blockquote>{reference.verses.map(verse => <p key={verse.number}><sup>{verse.number}</sup> {verse.text}</p>)}</blockquote>
    </div> : <p className="study-passage-text">Verse text is unavailable for this reference.</p>}
  </details>;
}

export function StudyScripture({ references }: { references: StudyReference[] }) {
  const [primary, ...related] = references;
  if (!primary) return null;
  return <div className="study-scripture-tools" role="group" aria-label="Scripture references">
    <Passage reference={primary} primary />
    {related.length > 0 && <details className="study-related-passages">
      <summary>Related Scripture ({related.length})</summary>
      {related.map(reference => <Passage key={reference.reference} reference={reference} />)}
    </details>}
  </div>;
}
