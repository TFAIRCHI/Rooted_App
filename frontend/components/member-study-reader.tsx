"use client";

import { useEffect, useRef, useState } from "react";
import type { Publication } from "../lib/member-server";
import { memoryVerseText } from "../../backend/contracts/study-memory-verses";
import { publishedStudyDate, publishedStudyListeningMinutes, publishedStudyReadingMinutes } from "../lib/published-study-metadata";
import { StudyReadingPlace, StudyScripture, StudySharing, type StudyReference } from "./study-reader-tools";
import { StudyAudio } from "./study-audio";
import { MixedStudyAudio, type NarrationVideo } from "./mixed-study-audio";
import { studyNarrationSteps } from "../../backend/contracts/study-narration";
import { PublicStudyActions } from "./public-study-actions";
import { StudyQuiz } from "./study-quiz";
import { StudyText } from "./study-text";
import { StudyMatching } from "./study-matching";
import { StudyVideoPlayer } from "./study-video-player";

const studyCallouts: Partial<Record<NonNullable<Publication["payload"]["blocks"]>[number]["type"], string>> = {
  scripture: "scripture-card",
  key_truth: "study-callout",
  discussion: "questions-card",
};

export function completionKey(churchId: string, studyId: string) {
  return `rooted:completed:public:${churchId}:${studyId}`;
}

export function StudyCompletionLabel({ churchId, studyId }: { churchId: string; studyId: string }) {
  const [completed, setCompleted] = useState(false);
  useEffect(() => {
    try { setCompleted(localStorage.getItem(completionKey(churchId, studyId)) === "true"); } catch { /* Reading is still available when storage is blocked. */ }
  }, [churchId, studyId]);
  return <span>{completed ? "Completed" : "Read this study →"}</span>;
}

type StudyExperience = {
  shareAllowed: boolean;
  churchName: string;
  timeZone: string;
  references: StudyReference[];
  origin?: string;
};

export function MemberStudyReader({ study, slug, preview = false, draftPreview = false, imageUrl, experience }: {
  study: Publication;
  slug: string;
  preview?: boolean;
  draftPreview?: boolean;
  imageUrl?: string;
  experience?: StudyExperience;
}) {
  const enhanced = !preview && !draftPreview ? experience : undefined;
  const root=useRef<HTMLElement>(null);
  const navigationMenu = useRef<HTMLDetailsElement>(null);
  const [narrationVideo, setNarrationVideo] = useState<NarrationVideo | null>(null);
  const [activeSection, setActiveSection] = useState("");
  const [completed, setCompleted] = useState(false);
  const [storageError, setStorageError] = useState("");
  const { payload } = study;
  const key = completionKey(study.churchId, study.id);
  const storageId = `${study.churchId}:${study.id}`;
  useEffect(() => {
    if(!draftPreview)try { setCompleted(localStorage.getItem(key) === "true"); } catch { /* Storage is optional for reading. */ }
  }, [key,draftPreview]);
  useEffect(() => {
    const sections = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-study-section]")??[]);
    const Observer=root.current?.ownerDocument.defaultView?.IntersectionObserver??globalThis.IntersectionObserver;
    if(!Observer)return;
    const observer = new Observer(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: "-25% 0px -60% 0px" });
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [payload.blocks, storageId]);
  const memoryVerses = study.memoryVerses ?? {};
  const bodyParagraphs = payload.body.split(/\n\s*\n/).filter(Boolean);
  const scriptureReference = payload.references?.join(" · ") || bodyParagraphs.find(text => /^Scripture:/i.test(text))?.replace(/^Scripture:\s*/i, "") || "";
  const subtitle = bodyParagraphs.find(text => /^Focus:/i.test(text))?.replace(/^Focus:\s*/i, "");
  const bodyReflection = bodyParagraphs.filter(text => !/^(Scripture|Focus):/i.test(text)).join("\n\n");
  const formattedBody = memoryVerseText(bodyReflection, memoryVerses);
  const reflectionParts = payload.reflection.split(/\n\s*\n/);
  const prayer = reflectionParts.find(text => /^Prayer:/i.test(text))?.replace(/^Prayer:\s*/i, "") || "Jesus, when everything around me feels uncertain, remind me that your words remain. Teach me to notice your faithfulness, to receive today with gratitude, and to place my hope in you. Amen.";
  const reflection = reflectionParts.filter(text => !/^Prayer:/i.test(text)).join("\n\n");
  const reading=payload.scriptureReading;
  const featured=reading?.verses.find(verse=>verse.number===reading.featuredVerse);
  const scripture=reading?reading.verses.map(verse=>`${verse.number} ${verse.text}`).join("\n\n"):scriptureReference || "Read the passage your church has shared, and notice the words that stay with you.";
  const minutes = enhanced
    ? publishedStudyReadingMinutes(payload)
    : Math.max(1, Math.ceil([payload.body, payload.reflection, payload.discussionQuestion, payload.application].join(" ").split(/\s+/).length / 200));
  const date = enhanced
    ? publishedStudyDate(study.publishedAt, enhanced.timeZone, { month: "long", day: "numeric" })
    : new Date(study.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });
  const churchPath = `/c/${encodeURIComponent(slug)}`;
  const studyPath = `${churchPath}/studies/${encodeURIComponent(study.id)}`;
  const references = enhanced?.references ?? [];
  const listeningMinutes = enhanced ? publishedStudyListeningMinutes(payload) : null;
  const primary = references[0];
  const resolvedVerse = primary?.verses?.find(verse => verse.number === reading?.featuredVerse) ?? primary?.verses?.[0];
  // Share a supplied verse only when the publication-bound resolver verifies its text.
  const shareVerse = featured && featured.number === resolvedVerse?.number && featured.text === resolvedVerse.text
    ? featured
    : resolvedVerse;
  const cardVerse = primary && shareVerse ? {
    text: shareVerse.text,
    reference: `${primary.reference.split(":")[0]}:${shareVerse.number}`,
  } : undefined;
  const paragraphs = (text: string) => text.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p className="reading-copy" key={index}>{paragraph}</p>);
  const sections = payload.blocks?.length ? payload.blocks.map(block=>[`block-${block.id}`,block.title]) : [["scripture", "Scripture"], ["reflection", "Reflection"], ["questions", "Discussion"], ["application", "Application"], ["prayer", "Prayer"]];
  const audioUrl = !draftPreview && !preview ? '/api/v1/public/churches/' + encodeURIComponent(slug) + '/studies/' + encodeURIComponent(study.id) + '/audio' : undefined;

  const narrationSteps = audioUrl ? studyNarrationSteps(payload) : [];
  const navigation = <details ref={navigationMenu} className="study-navigation" onKeyDown={event => {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")?.focus();
  }}>
    <summary><svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M4 6h16M4 12h16M4 18h16" /></svg><span>In this study</span></summary>
    <nav aria-label="Study sections">
      {sections.map(([id, label]) => <button type="button" key={id} aria-current={activeSection === id ? "location" : undefined} onClick={() => {
        const section = root.current?.ownerDocument.getElementById(id);
        if (!section) return;
        if (navigationMenu.current) navigationMenu.current.open = false;
        setActiveSection(id);
        section.focus({ preventScroll: true });
        const reducedMotion = section.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
        section.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
      }}>{label}</button>)}
      {!enhanced && featured && reading && <figure className="featured-scripture"><blockquote><em>{featured.text}</em></blockquote><figcaption>{reading.reference} · KJV 1769</figcaption></figure>}
    </nav>
  </details>;
  function toggleCompletion() {
    const next = !completed;
    setCompleted(next);
    try {
      localStorage.setItem(key, String(next));
      setStorageError("");
    } catch {
      setStorageError("Your completion is saved for this visit only.");
    }
  }

  return <main ref={root} id="main" className="study-page rooted-study-reader">
    <header className="study-hero" id={payload.blocks?.length ? undefined : "begin"} tabIndex={payload.blocks?.length ? undefined : -1} data-study-section={payload.blocks?.length ? undefined : ""}>
      <div className="study-hero-inner">
        <div className="study-date">
          {draftPreview && <span>Draft preview</span>}
          {date && <time dateTime={study.publishedAt}>{date}</time>}
        </div>
        <h1>{payload.title}</h1>
        {subtitle && <p className="study-subtitle">{subtitle}</p>}
        <details className="study-listening" open={Boolean(audioUrl)}>
          <summary><span>Listen to this study</span><span className="study-read-duration">{minutes && `${minutes} min read`}{minutes && listeningMinutes && " · "}{listeningMinutes && `${listeningMinutes} min listen (est.)`}</span></summary>
          {audioUrl && narrationSteps.length
            ? <MixedStudyAudio key={study.id} audioUrl={audioUrl} steps={narrationSteps} onVideoChange={setNarrationVideo} />
            : <StudyAudio audioUrl={audioUrl} studyId={study.id} storageId={enhanced ? storageId : undefined} />}
        </details>
      </div>
    </header>
    <div className="study-navigation-bar study-reader-toolbar" role="group" aria-label="Study navigation and reading tools">
      {navigation}
      {enhanced && <StudyReadingPlace key={storageId} root={root} storageId={storageId} />}
    </div>
    <div className="study-layout">
      <article className="study-article">
        {enhanced && (references.length > 0 || enhanced.shareAllowed) && <aside className="study-reference-panel" aria-label="Scripture and sharing">
          {cardVerse && <figure className="study-primary-verse"><blockquote>{cardVerse.text}</blockquote><figcaption>{cardVerse.reference} · KJV 1769</figcaption></figure>}
          <StudyScripture references={references} />
          {enhanced.shareAllowed && <StudySharing key={storageId} churchName={enhanced.churchName} title={payload.title} origin={enhanced.origin} path={studyPath} verse={cardVerse} />}
        </aside>}
        {payload.image && <figure className="study-illustration">
          <img src={imageUrl ?? `/api/v1/public/churches/${encodeURIComponent(slug)}/studies/${encodeURIComponent(study.id)}/image`} alt={payload.image.altText} loading="lazy" />
          <figcaption>{payload.image.altText}</figcaption>
        </figure>}
        {payload.blocks?.length ? payload.blocks.map(block => {
          const text = memoryVerseText(block.text, memoryVerses, block.title);
          const callout = studyCallouts[block.type] ?? (/^memory verse\b/i.test(block.title.trim()) ? "study-callout" : undefined);
          const showScripture = block.type === "scripture" && reading && text === block.text
            && block.text.split("\n").some(reference => reference.trim() === reading.reference);
          return <section key={block.id} id={`block-${block.id}`} tabIndex={-1} data-study-section className={callout}>
            <h2 className={callout ? "study-callout-title" : undefined}>{block.title}</h2>
            {block.type === "video_segment" ? <>
              <StudyText text={block.text} />
              {block.video
                ? <StudyVideoPlayer {...block.video} title={block.title} draftPreview={draftPreview} guided={narrationVideo?.blockId === block.id ? narrationVideo : undefined} />
                : <p>This video is currently unavailable. You can continue reading the study.</p>}
            </> : showScripture ? <>
              {paragraphs(block.text)}
              <blockquote>{scripture}</blockquote>
            </> : <>
              <StudyText text={text} />
              {block.quiz && <StudyQuiz quiz={block.quiz} />}
              {block.matching && <StudyMatching matching={block.matching} />}
            </>}
          </section>;
        }) : <>
          <section id="scripture" className="scripture-card" tabIndex={-1} data-study-section>
            <h2 className="study-callout-title">Scripture</h2>
            {reading && <p className="study-scripture-reference">{reading.reference} · KJV 1769</p>}
            <blockquote>{scripture}</blockquote>
          </section>
          <section id="reflection" tabIndex={-1} data-study-section>
            <h2>Reflection</h2>
            {formattedBody === bodyReflection ? paragraphs(bodyReflection) : <StudyText text={formattedBody} />}
            {paragraphs(reflection)}
          </section>
          <section id="questions" className="questions-card" tabIndex={-1} data-study-section>
            <h2 className="study-callout-title">Discussion</h2>
            {paragraphs(payload.discussionQuestion)}
          </section>
          <section id="application" tabIndex={-1} data-study-section><h2>Application</h2>{paragraphs(payload.application)}</section>
          <section id="prayer" tabIndex={-1} data-study-section><h2>Closing prayer</h2>{paragraphs(prayer)}</section>
        </>}
        {payload.quiz && !payload.blocks?.some(block => block.quiz) && <StudyQuiz quiz={payload.quiz} />}
        {payload.matching && !payload.blocks?.some(block => block.matching) && <StudyMatching matching={payload.matching} />}
        {!draftPreview && <div className="study-finish">
          <div>
            <h2 aria-live="polite">{completed ? "Study completed." : "Carry it with you."}</h2>
            {storageError && <p role="status">{storageError}</p>}
          </div>
          <button type="button" className={completed ? "complete-button done" : "complete-button"} aria-pressed={completed} onClick={toggleCompletion}>
            <span aria-hidden="true">✓</span> {completed ? "Completed" : "Mark as complete"}
          </button>
        </div>}
        {!preview && <div className="study-community"><PublicStudyActions key={`${study.churchId}:${study.id}`} publicationId={study.id} slug={slug} /></div>}
      </article>
    </div>
  </main>;
}
