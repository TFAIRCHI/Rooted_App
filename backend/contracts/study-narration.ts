export interface NarratedStudy {
  title:string;body:string;reflection:string;discussionQuestion:string;application:string;
  references?:string[];
  scriptureReading?:{reference:string;verses:{number:number;text:string}[]};
  quiz?:{prompt:string;choices:string[]};
  matching?:{prompt:string};
}

export function studyNarrationText(study:NarratedStudy):string {
  const scripture=study.scriptureReading;
  return [study.title,'Today’s scripture.',scripture?.reference??study.references?.join('. '),
    scripture?.verses.map(verse=>verse.text).join(' '),'Reflection.',study.body,study.reflection,
    'Pause and consider.',study.discussionQuestion,study.quiz?`Review quiz. ${study.quiz.prompt} ${study.quiz.choices.join('. ')}`:null,
    study.matching?.prompt,'Put it into practice.',study.application]
    .filter(Boolean).join('\n\n').replace(/\r\n/g,'\n').trim();
}
