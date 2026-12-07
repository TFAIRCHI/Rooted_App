export interface NarratedStudy {
  title:string;body:string;reflection:string;discussionQuestion:string;application:string;
  references?:string[];
  scriptureReading?:{reference:string;verses:{number:number;text:string}[]};
  quiz?:{prompt:string;choices:string[]};
  matching?:{prompt:string};
  blocks?: {
    id: string; type: string; title: string; text: string; video?: unknown;
    quiz?: { prompt: string; choices: string[] }; matching?: { prompt: string };
  }[];
}

export function studyNarrationText(study:NarratedStudy):string {
  const scripture=study.scriptureReading;
  return [study.title,'Today’s scripture.',scripture?.reference??study.references?.join('. '),
    scripture?.verses.map(verse=>verse.text).join(' '),'Reflection.',study.body,study.reflection,
    'Pause and consider.',study.discussionQuestion,study.quiz?`Review quiz. ${study.quiz.prompt} ${study.quiz.choices.join('. ')}`:null,
    study.matching?.prompt,'Put it into practice.',study.application]
    .filter(Boolean).join('\n\n').replace(/\r\n/g,'\n').trim();
}

export type StudyNarrationStep =
  | { kind: "audio"; text: string }
  | { kind: "video"; blockId: string; title: string; available: boolean };

type NarrationBlock = NonNullable<NarratedStudy["blocks"]>[number];

export function studyNarrationSteps(
  study: NarratedStudy,
  blockText: (block: NarrationBlock) => string = block => block.text,
): StudyNarrationStep[] {
  if (!study.blocks?.some(block => block.type === "video_segment")) return [];
  const steps: StudyNarrationStep[] = [];
  let narration = [study.title];
  function addAudio() {
    const text = narration.filter(Boolean).join("\n\n").replace(/\r\n/g, "\n").trim();
    if (text) steps.push({ kind: "audio", text });
    narration = [];
  }
  for (const block of study.blocks) {
    narration.push(block.title, blockText(block));
    if (block.type === "scripture" && study.scriptureReading &&
      block.text.split("\n").some(reference => reference.trim() === study.scriptureReading?.reference)) {
      narration.push(study.scriptureReading.verses.map(verse => verse.text).join(" "));
    }
    if (block.quiz) narration.push(block.quiz.prompt, block.quiz.choices.join(". "));
    if (block.matching) narration.push(block.matching.prompt);
    if (block.type === "video_segment") {
      addAudio();
      steps.push({ kind: "video", blockId: block.id, title: block.title, available: Boolean(block.video) });
    }
  }
  if (study.quiz && !study.blocks.some(block => block.quiz)) narration.push(study.quiz.prompt, study.quiz.choices.join(". "));
  if (study.matching && !study.blocks.some(block => block.matching)) narration.push(study.matching.prompt);
  addAudio();
  return steps;
}
