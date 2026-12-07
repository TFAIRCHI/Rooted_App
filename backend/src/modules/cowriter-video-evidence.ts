import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { demand } from '../api/errors.js';
import { studyBlockSchema, contentPayloadSchema } from '../../contracts/payloads.js';
import type { Membership } from '../infrastructure/database.js';
import { canonical, hash } from './revisions.js';
import { resolveKjv } from '../integrations/kjv.js';
import { bindVideoSourceToStudy, extractYoutubeUrls, getVideoSource, listVideoSources, normalizeYoutubeUrl, registerVideoSource } from './video-sources.js';

export const videoSourceIdsSchema = z.array(z.string().uuid()).max(5);
export const videoPlacement = z.enum(['after_scripture','before_reflection','before_discussion','before_application','conclusion']);
export const videoSelection = z.object({
  candidateId:z.string().min(1).max(100), placement:videoPlacement,
  introduction:z.string().trim().min(1).max(450).regex(/^[^<>]*$/),
  rationale:z.string().trim().min(1).max(500).regex(/^[^<>]*$/),
}).strict();
export type VideoSelection = z.infer<typeof videoSelection>;
export type EvidenceSource = Awaited<ReturnType<typeof getVideoSource>>;
export type Candidate = NonNullable<EvidenceSource['analysis']>['candidates'][number];
export type StudyContent = z.infer<typeof contentPayloadSchema>;
export type StudyBlock = z.infer<typeof studyBlockSchema>;
export const videoFeatureEnabled = () => process.env.STUDY_VIDEO_ENABLED === 'true';

export function requestedVideoRole(task: string) {
  const answer = /^\s*(?:use\s+(?:it\s+)?(?:as\s+)?)?(primary|supplemental|secondary|supporting)(?:\s+please)?[.!]?\s*$/i.exec(task.split('\n', 1)[0] ?? '');
  if (answer) return answer[1]!.toLowerCase() === 'primary' ? 'primary' : 'supplemental';
  const primary = /\b(?:primary|main|principal)\s+(?:teaching\s+)?(?:video\s+)?source\b/i.test(task);
  const supplemental = /\b(?:supplemental|secondary|supporting)\s+(?:teaching\s+)?(?:video\s+)?(?:source|resource|material)\b|\b(?:only\s+as\s+supplemental|for\s+additional\s+(?:illustrations|teaching))\b/i.test(task);
  if (primary && supplemental) {
    const videoSupplemental = /\b(?:video|youtube)\b[^.!?]{0,70}\b(?:supplemental|supporting|secondary)\b/i.test(task);
    const videoPrimary = /\b(?:video|youtube)\b[^.!?]{0,70}\b(?:primary|main|principal)\b/i.test(task);
    if (videoSupplemental !== videoPrimary) return videoSupplemental ? 'supplemental' : 'primary';
  }
  return primary === supplemental ? null : primary ? 'primary' : 'supplemental';
}

export async function collectVideoSources(client: PoolClient, member: Membership, churchId: string, input: { task:string; ids:string[]; studyId?:string; maxSources?:number }) {
  if (!videoFeatureEnabled()) return { ids: input.ids, clarification: null };
  const urls = extractYoutubeUrls(input.task);
  const ids = new Set(input.ids);
  demand(urls.length <= 5, 422, 'video_source_limit', 'Use up to five videos in one Co-Writer request.');
  const existing = await Promise.all(input.ids.map(id => getVideoSource(client, churchId, member, id)));
  const knownVideos = new Set(existing.map(source => source.videoId));
  const role = requestedVideoRole(input.task);
  let registeredSources: EvidenceSource[] | undefined;
  for (const url of urls) {
    const videoId = normalizeYoutubeUrl(url);
    if (videoId && knownVideos.has(videoId)) continue;
    registeredSources ??= await listVideoSources(client, churchId, member, input.studyId);
    const registered = registeredSources.find(source => source.videoId === videoId);
    if (registered) {
      ids.add(registered.id);
      knownVideos.add(registered.videoId);
      continue;
    }
    if (!role) return { ids: [...ids], clarification: 'Should each YouTube video be a primary teaching source or a supplemental source? Assign its role in Sources, or tell me which role to use.' };
    const source = await registerVideoSource(client, churchId, member, { url, role, studyId: input.studyId });
    ids.add(source.id);
    knownVideos.add(source.videoId);
  }
  demand(ids.size <= (input.maxSources??5), 422, 'video_source_limit', 'Too many video sources are attached to this request.');
  return { ids: [...ids], clarification: null };
}

export const sourceEvidenceHash = (source:EvidenceSource) => hash(canonical({
  role:source.role, videoId:source.videoId, durationSeconds:source.durationSeconds,
  playbackAvailable:source.playbackAvailable, analysis:source.analysis,
}));

export function usableCandidates(source: EvidenceSource) {
  return source.status === 'ready' && source.playbackAvailable && source.durationSeconds
    ? (source.analysis?.candidates ?? []).filter(candidate => candidate.startSeconds >= 0
      && candidate.endSeconds > candidate.startSeconds && candidate.endSeconds <= source.durationSeconds!
      && candidate.contextComplete!==false)
    : [];
}

export function requestsVideoClips(task: string) {
  return /\b(?:add|include|insert|find|select|suggest|embed|incorporate)\b[^.!?\n]{0,100}\b(?:clips?|excerpts?|segments?)\b/i.test(task);
}

export function videoClipAvailability(task: string, sources: EvidenceSource[]) {
  if (!requestsVideoClips(task) || !sources.length) return null;
  const ids = new Set(extractYoutubeUrls(task).map(normalizeYoutubeUrl));
  const requested = ids.size ? sources.filter(source => ids.has(source.videoId)) : sources;
  if (!requested.length || requested.some(source => usableCandidates(source).length)) return null;
  if (requested.some(source => ['validating', 'queued', 'analyzing'].includes(source.status))) {
    return 'Video processing is still underway. Your study is unchanged. Check Sources for progress and ask me to find clips once analysis is complete.';
  }
  if (requested.every(source => source.status === 'ready' && source.analysis)) {
    return 'The analysis found teaching themes, but no playback range passed the clip checks. Your study is unchanged. In Sources, you can rerun the analysis, or use Study Studio to preview and add a range you know.';
  }
  return 'There is no analyzed playback range for that video yet. Your study is unchanged. Open Sources to check playback and start or retry analysis.';
}

export function primaryVideoReferences(sources: EvidenceSource[]) {
  return [...new Set(sources.filter(source => source.role === 'primary').flatMap(source => (
    source.analysis?.candidates ?? []
  ).flatMap(candidate => candidate.spokenScriptureReferences)).filter(reference => !!resolveKjv(reference)))];
}

export function videoTeachingContext(sources: EvidenceSource[]) {
  return sources.flatMap(source => source.analysis ? [{
    role: source.role,
    summary: source.analysis.summary.slice(0, 450),
    themes: source.analysis.themes.slice(0, 5).map(theme => theme.slice(0, 120)),
  }] : []);
}

export function videoPreferences(requests: string[]) {
  const noClips=/\b(?:no|omit|exclude|skip|without)\s+(?:any\s+)?(?:video\s+(?:clips?|segments?)|embedded\s+videos?|videos?)\b/i;
  const clipCount=/\b(?:use|include|add|place|insert|limit to|at most|up to)\s+(?:exactly\s+)?(one|two|three|four|five|[0-5])\s+(?:(?:relevant|short|verified|video|teaching)\s+){0,5}(?:clips?|segments?)\b/i;
  const clipRequest=requests.findLast(message=>noClips.test(message)||clipCount.test(message))??'';
  const count=noClips.test(clipRequest)?'0':clipRequest.match(clipCount)?.[1]?.toLowerCase();
  const wordNumbers:Record<string,number> = { one:1,two:2,three:3,four:4,five:5 };
  const durationLimit=/\b(?:no longer than|longer than|under|at most|up to|maximum of|less than)\s+(one|two|three|four|five|\d{1,3})\s*(minutes?|seconds?)\b/i;
  const duration = requests.findLast(message=>durationLimit.test(message))?.match(durationLimit);
  const seconds = duration ? (wordNumbers[duration[1]!.toLowerCase()] ?? Number(duration[1])) * (/minutes?/i.test(duration[2]!) ? 60 : 1) : 600;
  return { maxClips:count ? wordNumbers[count] ?? Number(count) : 3, maxSeconds:Math.min(600, seconds) };
}

const stopwords = new Set(['a','an','the','this','that','will','with','your','from','what','learn','study','about','through','their']);
const keywords = (text:string) => new Set((text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).filter(term => !stopwords.has(term)));
export function rankedVideoCandidates(sources: EvidenceSource[], objective: string, used: Set<string>, maxSeconds=600) {
  const terms = keywords(objective);
  return sources.flatMap(source => usableCandidates(source)
    .filter(candidate => !used.has(candidate.id) && candidate.endSeconds-candidate.startSeconds <= maxSeconds)
    .map(candidate => {
      const evidence = keywords([candidate.title,candidate.summary,...candidate.spokenScriptureReferences,...candidate.inferredScriptureReferences].join(' '));
      const matched = [...terms].filter(term => evidence.has(term)).length;
      const duration = candidate.endSeconds-candidate.startSeconds;
      return { source, candidate, relevance: matched * 4 + (duration >= 30 && duration <= 180 ? 2 : 0) + Number(source.role === 'primary') };
    })
  ).sort((a,b) => b.relevance - a.relevance).slice(0, 8);
}

export function buildVideoBlock(source: EvidenceSource, candidate: Candidate, introduction: string, options: {id?:string;rationale?:string} = {}): StudyBlock {
  return studyBlockSchema.parse({
    id:options.id??randomUUID(), type:'video_segment', title:candidate.title, text:introduction,
    video:{
      sourceId:source.id,videoId:source.videoId,startSeconds:candidate.startSeconds,endSeconds:candidate.endSeconds,
      durationSeconds:source.durationSeconds,candidateId:candidate.id,summary:candidate.summary,rationale:options.rationale??candidate.rationale,contextFlags:candidate.contextFlags,
      scriptureReferences:[...new Set([...candidate.spokenScriptureReferences,...candidate.inferredScriptureReferences])],
      reviewStatus:'pending',
    },
  });
}

export function studyBlocks(content: StudyContent): StudyBlock[] {
  if (content.blocks?.length) return content.blocks;
  return [
    {type:'scripture' as const,title:'Scripture reading',text:content.references.join('\n')},
    {type:'introduction' as const,title:'Teaching',text:content.body},
    {type:'reflection' as const,title:'Reflection',text:content.reflection},
    {type:'discussion' as const,title:'Discussion question',text:content.discussionQuestion},
    {type:'application' as const,title:'Application',text:content.application},
  ].filter(block => block.text).map(block => ({ id:randomUUID(),...block }));
}

export function placeVideo(blocks: StudyBlock[], block: StudyBlock, placement: z.infer<typeof videoPlacement>) {
  const types = {after_scripture:'scripture',before_reflection:'reflection',before_discussion:'discussion',before_application:'application',conclusion:null};
  const index = blocks.findIndex(item => item.type === types[placement]);
  let insertion = index < 0 ? blocks.length : index;
  if(index >= 0 && placement === 'after_scripture'){
    insertion++;
    while(blocks[insertion]?.type==='video_segment')insertion++;
  }
  return [...blocks.slice(0,insertion),block,...blocks.slice(insertion)];
}

export async function applyVideoSelections(client: PoolClient, member: Membership, churchId: string, studyId: string, content:StudyContent, sources:EvidenceSource[], selections:VideoSelection[], used:Set<string>) {
  if (!selections.length) return content;
  let blocks = studyBlocks(content);
  const bound = new Map<string,EvidenceSource>();
  for (const selection of selections) {
    if (used.has(selection.candidateId)) continue;
    const source = sources.find(item => usableCandidates(item).some(candidate => candidate.id === selection.candidateId));
    if (!source) continue;
    const target = bound.get(source.id) ?? await bindVideoSourceToStudy(client,churchId,member,source.id,studyId);
    bound.set(source.id,target);
    const candidate = usableCandidates(target).find(item => item.id === selection.candidateId);
    if (!candidate) continue;
    blocks = placeVideo(blocks,buildVideoBlock(target,candidate,selection.introduction,{rationale:selection.rationale}),selection.placement);
    used.add(selection.candidateId);
  }
  return {...content,blocks};
}
