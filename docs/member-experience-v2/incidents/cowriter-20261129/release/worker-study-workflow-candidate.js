import { DateTime } from 'luxon';
import { z } from 'zod';
import { completeDaySchema, completeDayWithoutQuizSchema, completeDayWithQuizSchema, completeDayWithMatchingSchema, directionSchema, workflowPlanSchema } from '../../contracts/study-workflow.js';
import { CowriterAdapter, cowriterInstructions } from './cowriter.js';
import { IntegrationError, hasDisallowedControls } from './errors.js';
import { object, providerJson } from './http.js';
import { resolveKjv } from './kjv.js';
const text = (max) => z.string().trim().min(1).max(max);
const proposedPlanSchema = z.object({
    reply: text(1500),
    weekOffset: z.number().int().min(0).max(12), dayCount: z.number().int().min(1).max(21), theme: text(1000), progression: text(1500),
    direction: directionSchema, questions: z.array(text(500)).max(3), assumptions: z.array(text(500)).max(10),
    days: z.array(z.object({ weekday: z.number().int().min(0).max(20), title: text(500), objective: text(1000), theme: text(1000), references: z.array(text(100)).min(1).max(10) }).strict()).min(1).max(21),
}).strict();
export const sourceReferences = (value) => [...new Set((value.match(/(?:[1-3]\s+)?(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song of (?:Songs|Solomon)|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)\s+\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?/gi) ?? []).map(ref => ref.replace(/\s+/g, ' ').replaceAll('–', '-')))];
export function weekSunday(now, zone) {
    const local = DateTime.fromJSDate(now, { zone });
    if (!local.isValid)
        throw new IntegrationError('INVALID_ZONE', 'A valid church timezone is required', 422);
    return local.startOf('day').minus({ days: local.weekday % 7 }).toISODate();
}
export function validateWorkflowPlan(value, allowed, zone) {
    const plan = workflowPlanSchema.parse(value);
    const start = DateTime.fromISO(plan.weekStart, { zone });
    if (!start.isValid || start.weekday !== 7 || new Set(plan.days.map(day => day.date)).size !== plan.days.length || plan.days.some(day => day.date < plan.weekStart || day.date > start.plus({ days: 20 }).toISODate() || day.references.some(ref => !allowed.includes(ref))))
        throw new IntegrationError('INVALID_PLAN', 'Choose unique dates within three weeks of the first Sunday and references from the reviewed source', 422);
    return plan;
}
export function validateCompleteDay(value, date, sourceId, allowed, quizRequested = false, matchingRequested = false) {
    // Normalize only nullable wire representations of originally optional fields.
    // Preserve unknown properties so the existing strict runtime schema rejects them.
    const omitNulls = (input, keys) => Object.fromEntries(Object.entries(input).filter(([key, item]) => item !== null || !keys.includes(key)));
    const isRecord = (input) => !!input && typeof input === 'object' && !Array.isArray(input);
    let normalized = value;
    if (isRecord(value) && isRecord(value.content)) {
        const content = omitNulls(value.content, ['blocks', 'audience', 'distribution', 'quiz', 'matching']);
        if (Array.isArray(content.blocks))
            content.blocks = content.blocks.map(block => isRecord(block) ? omitNulls(block, ['quiz', 'matching']) : block);
        normalized = { ...value, content };
    }
    const result = completeDaySchema.parse(normalized);
    const fields = ['title', 'references', 'body', 'reflection', 'discussionQuestion', 'application', 'outboundPreview'];
    const quiz = result.content.quiz;
    const matching = result.content.matching;
    const badText = (text) => hasDisallowedControls(text) || /<[^>]*>|https?:\/\//i.test(text);
    const badQuiz = quiz && (!allowed.includes(quiz.reference) || !result.content.references.includes(quiz.reference) || [quiz.prompt, quiz.explanation, ...quiz.choices].some(badText));
    const badMatching = matching && (!allowed.includes(matching.reference) || !result.content.references.includes(matching.reference) || [matching.prompt, matching.explanation, ...matching.pairs.flatMap(pair => [pair.left, pair.right])].some(badText));
    if (result.date !== date || fields.some(field => !result.evidence.some(item => item.field === field && item.sourceId === sourceId)) || result.evidence.some(item => item.sourceId !== sourceId) || !result.content.references.length || result.content.references.some(ref => !allowed.includes(ref)) || Object.values(result.content).some(value => typeof value === 'string' && (!value.trim() || badText(value))) || quizRequested && !quiz || matchingRequested && !matching || badQuiz || badMatching)
        throw new IntegrationError('INVALID_COMPLETE_DAY', 'The model did not return a complete, source-grounded day. No drafts were saved.', 502);
    return result;
}
export function validateStoryRetelling(body, excerpt, task) {
    if (!/\b(story|retell|narrative|account)\b/i.test(task))
        return;
    const excluded = new Set(['The', 'This', 'That', 'When', 'Then', 'After', 'Before', 'Church', 'Bible', 'Study', 'Story', 'Reviewed', 'Full', 'Source', 'John', 'Jesus', 'God', 'Lord']);
    const names = [...new Set(excerpt.match(/\b[A-Z][a-z]{2,}\b/g) ?? [])].filter(name => !excluded.has(name));
    if (names.length >= 2 && names.filter(name => new RegExp(`\\b${name}\\b`, 'i').test(body)).length < 2)
        throw new IntegrationError('STORY_RETELLING_MISSING', 'The draft does not retell enough named events from the reviewed source. Revise the story direction and retry.', 422);
}
export function selectSourceExcerpt(source, task, limit = 4000) {
    if (source.length <= limit)
        return source;
    const terms = [...new Set((task.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(word => !['study', 'story', 'explain', 'create', 'write', 'about', 'from', 'with', 'this', 'that'].includes(word)))];
    let best = { text: source.slice(0, limit), score: -1, start: 0 };
    for (let start = 0; start < source.length; start += Math.max(1, Math.floor(limit / 2))) {
        const text = source.slice(start, start + limit), lower = text.toLowerCase();
        const score = terms.reduce((sum, word) => sum + (lower.includes(word) ? 1 : 0), 0);
        if (score > best.score)
            best = { text, score, start };
    }
    if (terms.length > 0 && best.score === 0 && /\b(story|article|narrative)\b/i.test(task))
        throw new IntegrationError('STORY_SOURCE_NOT_FOUND', 'The requested story could not be located in the source. Select a shorter excerpt or add identifying details.', 422);
    return `[Reviewed source excerpt, characters ${best.start + 1}-${best.start + best.text.length}]\n` + best.text + '\n[Full source remains available for human review.]';
}
export function prepareWorkflowRequest(input, outputLimit = 3000) {
    if (input.sourceText.length > 4000)
        input = { ...input, sourceText: selectSourceExcerpt(input.sourceText, input.task) };
    if (!input.clarificationOnly) {
        const scripture = input.allowedReferences.map(reference => resolveKjv(reference)).filter((reading) => !!reading).map(reading => ({ reference: reading.reference, text: reading.verses.map(verse => `${verse.number} ${verse.text}`).join(' ') }));
        if (JSON.stringify(scripture).length > 9000)
            throw new IntegrationError('SCRIPTURE_CONTEXT_LIMIT', 'Choose a shorter primary KJV reading for this study', 422);
        input = { ...input, scriptureContext: scripture };
    }
    if (input.clarificationOnly) {
        if (Buffer.byteLength(JSON.stringify(input) + cowriterInstructions) + 1600 > 25000)
            throw new IntegrationError('WORKFLOW_INPUT_LIMIT', 'Shorten the conversation before sending another message', 422);
        return { input, schema: {}, instructions: cowriterInstructions, outputLimit: 1500, reservation: 26500 };
    }
    const base = input.kind === 'plan' ? proposedPlanSchema : input.matchingRequested ? completeDayWithMatchingSchema : input.quizRequested ? completeDayWithQuizSchema : completeDayWithoutQuizSchema;
    const json = z.toJSONSchema(base, { target: 'draft-7' });
    delete json.$schema;
    function constrain(node, key = '') {
        if (!node || typeof node !== 'object')
            return;
        const value = node;
        if (Object.hasOwn(value, 'const')) {
            value.enum = [value.const];
            delete value.const;
        }
        if (value.format === 'date') {
            delete value.format;
            value.pattern = '^\\d{4}-\\d{2}-\\d{2}$';
        }
        if (key === 'sourceId')
            value.enum = [input.sourceId];
        if (key === 'references' && value.items)
            value.items.enum = input.allowedReferences;
        if (key === 'reference' && (input.quizRequested || input.matchingRequested))
            value.enum = input.allowedReferences;
        if (value.type === 'object' && value.properties)
            for (const [name, child] of Object.entries(value.properties))
                constrain(child, name);
        if (value.items)
            constrain(value.items);
        for (const union of ['anyOf', 'oneOf'])
            if (Array.isArray(value[union]))
                for (const child of value[union])
                    constrain(child, key);
    }
    constrain(json);
    const instructions = cowriterInstructions + ' Use only the supplied allowedReferences exactly. The exact KJV verse text in scriptureContext is read-only context; do not write or paraphrase it as canonical quotation in the content fields. Rooted attaches the verified reading after drafting. For a plan include a conversational reply that directly answers the latest question, explains your understanding or proposed adjustment, and asks for confirmation without claiming any action was taken. Interpret the request and follow-up in context, propose 1–21 days across up to three weeks. weekday is the day offset from the first Sunday (0–20), so a three-week Monday/Wednesday/Friday series uses offsets 1,3,5,8,10,12,15,17,19. weekOffset is counted from referenceSunday; next week is 1. Honor the latest USER corrections over earlier assistant suggestions, especially dates. If the user asks for consecutive days starting on a date, use consecutive calendar days rather than assuming a Monday/Wednesday/Friday cadence. Preserve the agreed audience, reading duration, requested prayers and exclusions. Split sermon notes into distinct study sections, one per requested date. A requested three-day recap starting Monday November 16 every other day needs separate studies on November 16, 18 and 20. For each day, when requested, include exactly two numbered recap quiz questions in the body and a clearly labeled Memory verse with an allowed Scripture reference. Use the supplied verified KJV context for that verse. These belong in the study text, never in image instructions. If the user asks to explain a source story, retell the actual events, people and outcome supported by the selected excerpt before discussing its teaching value. Do not invent missing facts or merely explain why the story was included. Ask at most three focused questions only when material context is missing. Do not repeat answered questions. Otherwise use clearly labeled assumptions for adult mixed familiarity and simple-to-intermediate depth. For a day return the full content schema, every text field meaningfully filled, a body sized to the agreed reading duration (normally 300–450 words; a roughly five-minute devotional can include 450–600 words with reflection and prayer), include a closing prayer in the body when requested, nonempty references, and evidence for ALL seven fields with exact sourceId and spanId outline. No HTML, hyperlinks, publication or approval claims.';
    const fullInstructions = instructions + (input.quizRequested ? ' Include one multiple-choice review quiz grounded in an allowed passage. Use three or four distinct choices, exactly one correctIndex, a clear explanation, and a reference identical to an allowed reference included in the study. Do not ask an ambiguous doctrinal question.' : '') + (input.matchingRequested ? ' Include one matching activity grounded in an allowed passage. Use three to five distinct left/right pairs, a clear explanation, and a reference identical to an allowed reference included in the study. Each right answer must correspond to exactly one left term. Do not test ambiguous doctrinal interpretations.' : '');
    const size = Buffer.byteLength(JSON.stringify(input) + JSON.stringify(json) + fullInstructions) + 256;
    if (size > 25000)
        throw new IntegrationError('WORKFLOW_INPUT_LIMIT', 'Shorten the source or conversation; this step exceeds the 25,000-token conservative context allowance', 422);
    if (outputLimit < 1 || outputLimit > 4000)
        throw new IntegrationError('WORKFLOW_OUTPUT_LIMIT', 'Day output allowance must be between 1 and 4,000 tokens', 422);
    return { input, schema: json, instructions: fullInstructions, outputLimit, reservation: size + outputLimit };
}
export class WorkflowModel {
    config;
    constructor(config) {
        this.config = config;
    }
    async generate(prepared) {
        if (prepared.input.clarificationOnly) {
            const input = prepared.input;
            const response = await new CowriterAdapter(this.config).chat({ task: input.task, history: input.history.map(item => ({ role: item.role === 'user' ? 'user' : 'assistant', content: item.text })), context: { originalRequest: input.originalRequest, churchTimeZone: input.timeZone, weekBeginningSunday: input.referenceSunday, profile: input.profile, sourceText: input.sourceText || null, mode: 'Clarify the request in conversation. Confirm your understanding, ask at most two focused questions for missing audience, timing or teaching direction. No study has been created. Do not invent sermon grounding or claim any action. Study creation requires reviewed source passages and either a new series created from this conversation or an existing series, followed by separate intention and per-day confirmations. Explain this conversationally when relevant; never require a form before answering the user.' } });
            return { value: null, reply: response.text, responseId: response.responseId, model: response.model, usage: response.usage };
        }
        const response = object(await providerJson(this.config.fetch ?? globalThis.fetch, `${this.config.baseUrl}/responses`, {
            method: 'POST', headers: { 'api-key': this.config.apiKey, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(45000),
            body: JSON.stringify({ model: this.config.model, store: false, instructions: prepared.instructions, input: [{ role: 'user', content: [{ type: 'input_text', text: JSON.stringify(prepared.input) }] }], tools: [], reasoning: { effort: 'none' }, max_output_tokens: prepared.outputLimit, text: { format: { type: 'json_schema', name: prepared.input.kind === 'plan' ? 'workflow_plan' : 'complete_study_day', strict: true, schema: prepared.schema } } }),
        }, true));
        if (response.status !== 'completed' || typeof response.id !== 'string' || typeof response.model !== 'string' || !Array.isArray(response.output))
            throw new IntegrationError('WORKFLOW_INCOMPLETE', 'Azure returned incomplete output; no draft set was saved', 502);
        const chunks = [];
        for (const item of response.output) {
            const message = object(item);
            if (message.type === 'reasoning')
                continue;
            if (message.type !== 'message' || message.role !== 'assistant' || !Array.isArray(message.content))
                throw new IntegrationError('INVALID_WORKFLOW_OUTPUT', 'Unexpected model output', 502);
            for (const part of message.content) {
                const content = object(part);
                if (content.type === 'refusal')
                    throw new IntegrationError('WORKFLOW_REFUSAL', 'The model declined this request', 422);
                if (content.type !== 'output_text' || typeof content.text !== 'string')
                    throw new IntegrationError('INVALID_WORKFLOW_OUTPUT', 'Expected structured text', 502);
                chunks.push(content.text);
            }
        }
        const usage = object(response.usage);
        if (!Number.isSafeInteger(usage.input_tokens) || !Number.isSafeInteger(usage.output_tokens) || Number(usage.input_tokens) < 0 || Number(usage.input_tokens) > 25000 || Number(usage.output_tokens) < 0 || Number(usage.output_tokens) > prepared.outputLimit)
            throw new IntegrationError('INVALID_WORKFLOW_USAGE', 'Provider usage was missing or invalid', 502);
        let parsed;
        try {
            parsed = JSON.parse(chunks.join(''));
        }
        catch {
            throw new IntegrationError('INVALID_WORKFLOW_OUTPUT', 'Model output was not complete JSON', 502);
        }
        const input = prepared.input;
        let value;
        let reply;
        try {
            if (input.kind === 'day') {
                value = validateCompleteDay(parsed, input.date, input.sourceId, input.allowedReferences, !!input.quizRequested, !!input.matchingRequested);
                validateStoryRetelling(value.content.body, input.sourceText, input.task);
            }
            else {
                const legacySchema = !prepared.schema.properties?.reply;
                const proposed = proposedPlanSchema.parse(legacySchema ? { ...object(parsed), reply: 'Review this proposed direction before any study is created.' } : parsed);
                reply = proposed.reply;
                if (proposed.dayCount !== proposed.days.length || new Set(proposed.days.map(day => day.weekday)).size !== proposed.days.length)
                    throw new Error('Date count mismatch');
                const start = DateTime.fromISO(input.referenceSunday, { zone: input.timeZone }).plus({ weeks: proposed.weekOffset });
                value = validateWorkflowPlan({ theme: proposed.theme, progression: proposed.progression, weekStart: start.toISODate(), direction: proposed.direction, questions: proposed.questions, assumptions: proposed.assumptions, days: proposed.days.map(day => ({ date: start.plus({ days: day.weekday }).toISODate(), title: day.title, objective: day.objective, theme: day.theme, references: day.references })).sort((a, b) => a.date.localeCompare(b.date)) }, input.allowedReferences, input.timeZone);
            }
        }
        catch (error) {
            throw Object.assign(error instanceof IntegrationError ? error : new IntegrationError('INVALID_WORKFLOW_OUTPUT', 'Model output failed complete-field, date or source validation. No drafts were saved.', 502), { usage: { inputTokens: Number(usage.input_tokens), outputTokens: Number(usage.output_tokens) }, responseId: response.id });
        }
        return { value, ...(reply ? { reply } : {}), responseId: response.id, model: response.model, usage: { inputTokens: Number(usage.input_tokens), outputTokens: Number(usage.output_tokens) } };
    }
}
