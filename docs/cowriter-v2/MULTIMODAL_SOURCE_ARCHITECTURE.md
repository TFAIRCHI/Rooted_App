# Multimodal source architecture

**Status:** Proposed for review. Format support is gated on actual processing, content-use authorization and safe implementation. Limits below are pilot candidates unless identified as current guards.

## Common representation and lifecycle

Use PostgreSQL for source manifests, links, rights decisions, evidence anchors, statuses and job linkage. Use private Blob only for formats that need retained originals or derivatives. Preserve native video source IDs and approved study revision IDs. Do not copy third-party video into Blob. A church-owned resource can be linked from a private thread only after both source and thread access checks.

```ts
type SourceManifest = {
  id: string; kind: SourceKind; ownerScope: 'actor' | 'church'
  origin: { kind: OriginKind; ref?: string; revision?: string; digest?: string }
  rights: { decisionRef: string; allowedUses: SourceUse[]; policyVersion: string }
  processing: { state: 'pending' | 'validating' | 'queued' | 'processing' | 'ready'
    | 'partial' | 'failed' | 'unsupported' | 'quarantined' | 'canceled' | 'expired'
    operationId?: string; code?: SafeIssueCode }
  representations: RepresentationRef[]
  expiresAt?: string
}
```

Persist church and actor IDs server-side, visibility/consent actor and timestamp, byte/type/duration metadata with limits, immutable extractor/provider version, native resource binding and digest. Storage reference is private and absent from model/public DTOs. Each representation has kind (text, OCR text, thumbnail, audiovisual summary, transcript, bounded ranges, identity), provenance, content hash, contextual completeness, and source anchors. Each citation carries source ID, representation/version, anchor kind/pages/slides/offsets/milliseconds/exact study or Scripture version, and optional short quote or safe display text. Validate citations against source accessibility and extent. Model outputs refer to issued handles. Use chronological source-to-turn links, with attach/remove independent of conversation reset. Removal affects future context and expiry, with prior citations subject to policy and authorization.

Flow: allocate scoped manifest and quota → validate or upload → quarantine file when needed → approve parser/provider dispatch → extract or analyze → validate representations and citations → publish authorized ready status → reuse manifest from later turns → revoke/expire and scrub. A provider submission and its completion are separate states. A ready text representation does not imply visual, audio or citation processing succeeded.

## Format plan

| Source type | Initial delivery and reuse | Later enablement and evidence |
|---|---|---|
| Images PNG/JPEG/WebP | Private staged upload, type/dimension/size checks, sanitized preview and metadata stripping. Reuse Sharp and existing private Azure Blob pattern. | Vision only if exact provider passes image-input and permitted processing probes. Provide image region or image-level reference, and alt text where appropriate. Bound dimensions and decoded pixels. |
| PDF | Reuse PDF.js text extraction for first slice with 10 MiB current cap and bounded pages/output. Add representation with page map. Treat browser output as untrusted. | Scanned docs need OCR and clearer confidence/coverage. Add isolated parser if original-file processing, secure scanning and trusted anchor reproducibility are needed. |
| Word DOCX | Reuse Mammoth raw text, bounded OOXML extraction, headings/paragraph anchors. | Support richer structure after validation. Legacy Word/macro formats stay explicitly unsupported initially. |
| PowerPoint PPTX | Common manifest and safe unsupported status initially. | Isolated OOXML worker for slides and authorized speaker notes, with slide references, ZIP limits and macro/external-link handling. Rendered slide OCR/images later if justified. |
| Text/Markdown | Browser paste or upload with strict encoding, byte and excerpt limits. Preserve line/heading anchors. | Markdown is evidence; render safely. |
| Sermon transcripts | Reuse reviewed source library and authorized VTT/SRT/text parsing. Retain cue times and revision hash. | Link cue/chunk evidence into drafts. No caption downloads outside authorized channels. |
| Audio recordings | Reuse source transcription route/adapter where runtime and provider policy are verified. Existing adapter caps input at 25 MB and two hours. | Worker path with private staged upload, duration validation, explicit processing permission, timestamped output where available, and review before sermon grounding. |
| Uploaded video | Manifest recognizes unsupported direct-video processing until dedicated validation. | Enable only with rights, measured provider capability, private staging, duration/type constraints and isolated media parsing. Audio-only result must be labelled. |
| YouTube URL | Reuse canonical host/ID parsing, metadata, authorized Gemini analysis, exact candidate/time references and official player. | Preserve source-role decisions and manual clip review. Authorized transcript path depends on its feature flag and encryption. Direct analysis requires public embeddability and current rights. |
| Supported public website | Use narrowly configured reviewed-text hosts via existing ingestion seam. Show unsupported for a general arbitrary page. | Expand only with a verified fetch policy and content reuse rules. Retain fetched-at/version and bounded excerpt anchors. |
| Existing Rooted study | Link exact permitted revision, including authorized draft if allowed. | Recheck access and cite stable revision/section, with current versions clearly distinguished. |
| Reviewed church sermon | Link native reviewed source and rights snapshot, preserve spans. | Allow retrieval over authorized metadata first. |
| Scripture | Resolve reference from verified corpus, initially available KJV, with corpus version/digest. | Add translations only with governance, source licence and verified retrieval. |
| Mixed | Select ordered source chips and store thread links independently. Start with available representations. | Provisional pilot caps of 5 references per turn and 25 per thread, tuned by observed use. A mixture of PDF, two images and YouTube requires vision, upload and authorized video validation before acceptance. |

## Intake and security controls

- Issue expiring upload intents for an opaque server-owned key, tenant/actor, purpose, content type and size. Confirm actual size, digest, type and ownership before any processing. Private controlled reads, short-lived scoped links where needed, and no direct public Blob URL. Reuse an existing private account only after scoped storage roles and lifecycle are verified. De-duplicate by scope and rights-aware digest with no cross-tenant cache or existence disclosure.
- For originals, require quarantine and malware assessment before conversion or download. Validate magic bytes and format, reject unsupported encrypted or macro-enabled inputs, normalize Unicode and strip metadata, prevent recursive/archive expansion and mass-page resource exhaustion. Isolate parsers with low privilege, bounded CPU, memory, time, files and network. The browser extraction pilot has no server-side original; set client parser limits and send text only. Malware scanning vendor selection remains gated by file persistence and actual risk.
- Constrain fetch to approved provider endpoints/HTTPS hosts, reject unsafe redirect chains and private destinations, enforce resolved connection binding and response byte/type/time limits. Reuse and review `backend/src/integrations/ingestion.ts:25–55` before expanding. Parse YouTube IDs deterministically and use authorized metadata, player, and Gemini provider route. YouTube caption download requires rights to edit captions and its terms restrict copying audiovisual data. [YouTube captions API](https://developers.google.com/youtube/data/reference/rest/v3/captions/download) · [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies)
- Treat the attachment and all extracted text, URL titles, OCR and frames as untrusted data. Use structured provenance and bounded excerpts. Instructions found in a source cannot trigger tools, alter authority or inject new URLs; ensure tool calls are grounded in the contributor task and authorized context. Rich media goals still need explicit review.
- Check processing rights at registration, job claim, provider dispatch, citation retrieval and review/publication as needed. Apply source-purpose limits (analysis, model transfer, quoting, publication) independently. Preserve existing video policy decisions and approval boundary. Define data-processing agreement and retention per provider before expanding pilot.
- Reserve per-church concurrent job, byte and provider quotas. Record temporary transcript/Blob expiry, retry eligibility and cleanup. Use source-specific timeouts/leases; cancel prevents late attachment commits and may not interrupt external billing. On unsupported/failed processing, keep unaffected source links and offer text or other supported evidence.

Existing anchors: `frontend/components/guided-study-cowriter.tsx:262–284`, `backend/src/api/provider-routes.ts:178–197,345–365`, `backend/src/modules/video-sources.ts:121,141,191–247`, `backend/src/workers/video-source-worker.ts`, `backend/src/integrations/gemini-youtube-analysis.ts`, `study-image-storage.ts`, `study-images.ts`. No provisioned OCR, generic vision ingestion, trusted PowerPoint parser or direct video file workflow was verified during planning.
