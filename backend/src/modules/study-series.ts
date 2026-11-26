import { DateTime } from 'luxon';
import type { WorkflowPlan } from '../../contracts/study-workflow.js';

export function anchorStudyPlan(plan:WorkflowPlan,startDate:string,request:string):WorkflowPlan {
  const start=DateTime.fromISO(startDate,{zone:'UTC'});
  const original=DateTime.fromISO(plan.days[0]!.date,{zone:'UTC'});
  const interval=/\bevery other day\b/i.test(request)?2:/\b(?:consecutive|every day|daily)\b/i.test(request)?1:null;
  const multiple=requestsStudySeries(request);
  return {...plan,weekStart:start.minus({days:start.weekday%7}).toISODate()!,days:(multiple?plan.days:plan.days.slice(0,1)).map((day,index)=>({...day,date:start.plus({days:interval===null?Math.round(DateTime.fromISO(day.date,{zone:'UTC'}).diff(original,'days').days):index*interval}).toISODate()!}))};
}

export function requestsStudySeries(request:string):boolean {
  return /\b(?:[2-9]|1\d|20|21|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*(?:day|week|stud(?:y|ies))\b|\b(?:series|studies|every other day)\b/i.test(request);
}

export function studyVisualPrompt(day:{date:string;title:string;objective:string;theme:string}):string {
  return `Create one simple, uncluttered visual for this study only. One subject or symbolic scene, calm background, no text, lettering, dates, quiz, verse text, panels, collage, infographic, or study layout. Do not depict other days. Study theme: ${day.theme}. Title: ${day.title}. Teaching focus: ${day.objective}.`.slice(0,3500);
}
