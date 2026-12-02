import { z } from 'zod';

export const studyQuizSchema = z.object({
  type:z.literal('multiple_choice'), prompt:z.string().trim().min(10).max(500),
  choices:z.array(z.string().trim().min(1).max(200)).min(3).max(4),
  correctIndex:z.number().int().min(0).max(3),
  explanation:z.string().trim().min(10).max(1000), reference:z.string().trim().min(1).max(100),
}).strict().refine(quiz=>quiz.correctIndex<quiz.choices.length&&new Set(quiz.choices.map(choice=>choice.toLowerCase())).size===quiz.choices.length,{message:'Quiz answer must identify one distinct choice'});

export const studyMatchingSchema = z.object({
  type:z.literal('matching'), prompt:z.string().trim().min(10).max(500),
  pairs:z.array(z.object({left:z.string().trim().min(1).max(200),right:z.string().trim().min(1).max(200)}).strict()).min(3).max(5),
  explanation:z.string().trim().min(10).max(1000), reference:z.string().trim().min(1).max(100),
}).strict().refine(activity=>new Set(activity.pairs.map(pair=>pair.left.toLowerCase())).size===activity.pairs.length&&new Set(activity.pairs.map(pair=>pair.right.toLowerCase())).size===activity.pairs.length,{message:'Matching pairs must have distinct terms and answers'});

export const planPayloadSchema = z.object({
  schemaVersion: z.literal(1), title: z.string().max(500),
  primaryScripture: z.object({ reference: z.string().max(500), translation: z.string().max(100).nullable() }),
  learningObjective: z.string().max(10000), outline: z.array(z.string().max(10000)).max(100),
  discussionQuestion: z.string().max(10000), notes: z.string().max(50000), extensions: z.array(z.unknown()).max(50),
}).strict();

export const studyVideoSegmentSchema = z.object({
  sourceId: z.string().uuid(),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  startSeconds: z.number().int().min(0),
  endSeconds: z.number().int().positive(),
  durationSeconds: z.number().int().positive().optional(),
  candidateId: z.string().uuid().optional(),
  summary: z.string().trim().max(1200).optional(),
  rationale: z.string().trim().max(1200).optional(),
  scriptureReferences: z.array(z.string().trim().min(1).max(100)).max(15).optional(),
  contextFlags: z.array(z.string().trim().min(1).max(500)).max(8).optional(),
  reviewStatus: z.enum(['pending','approved','rejected']),
}).strict().refine(video=>video.startSeconds<video.endSeconds&&(video.durationSeconds===undefined||video.endSeconds<=video.durationSeconds),{
  message:'Choose a playback range within the video duration',
});

export const studyTextBlockSchema = z.object({
  id:z.string().uuid(),
  type:z.enum(['scripture','introduction','key_truth','discussion','reflection','application','quiz','activity','media','prayer','resource']),
  title:z.string().trim().min(1).max(200),
  text:z.string().max(20000),
  quiz:studyQuizSchema.optional(),
  matching:studyMatchingSchema.optional(),
}).strict();

export const studyBlockSchema = studyTextBlockSchema.extend({
  type:z.enum([...studyTextBlockSchema.shape.type.options,'video_segment']),
  video:studyVideoSegmentSchema.optional(),
}).strict().refine(block=>block.type==='video_segment'?!!block.video&&!block.quiz&&!block.matching:!block.video,{
  message:'Video playback ranges belong to Video Segment blocks',
});

export const contentPayloadSchema = z.object({
  schemaVersion: z.literal(1), title: z.string().max(500), body: z.string().max(100000),
  reflection: z.string().max(20000), discussionQuestion: z.string().max(10000), application: z.string().max(20000),
  references: z.array(z.string().max(1000)).max(100), outboundPreview: z.string().max(2000),
  quiz:studyQuizSchema.optional(),
  matching:studyMatchingSchema.optional(),
  blocks:z.array(studyBlockSchema).max(100).refine(blocks=>new Set(blocks.map(block=>block.id)).size===blocks.length,{message:'Study block identifiers must be unique'}).optional(),
  audience:z.string().trim().max(200).optional(),
  distribution:z.discriminatedUnion('mode',[
    z.object({mode:z.literal('congregation'),groupIds:z.array(z.string().uuid()).max(0)}).strict(),
    z.object({mode:z.literal('groups'),groupIds:z.array(z.string().uuid()).min(1).max(50).refine(ids=>new Set(ids).size===ids.length)}).strict(),
  ]).optional(),
  scriptureReading:z.object({reference:z.string().max(100),translation:z.literal('KJV'),edition:z.literal('1769'),source:z.string().max(100),digest:z.string().length(64),verses:z.array(z.object({number:z.number().int().positive(),text:z.string().min(1).max(2000)}).strict()).min(1).max(30),featuredVerse:z.number().int().positive()}).strict().optional(),
  image:z.object({assetId:z.string().uuid(),altText:z.string().trim().min(10).max(500)}).strict().optional(),
}).strict();
