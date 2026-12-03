"use client";

import Link from "next/link";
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

function Mark({ className }: { className: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 100 100" fill="none"><path d="M50 5V95M5 50H95M18 18L82 82M82 18L18 82" /></svg>;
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
  const [activeSection, setActiveSection] = useState("begin");
  const [completed, setCompleted] = useState(false);
  const [storageError, setStorageError] = useState("");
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
  }, [storageId]);
  const { payload } = study;
  const memoryVerses = study.memoryVerses ?? {};
  const bodyParagraphs = payload.body.split(/\n\s*\n/).filter(Boolean);
  const scriptureReference = payload.references?.join(" · ") || bodyParagraphs.find(text => /^Scripture:/i.test(text))?.replace(/^Scripture:\s*/i, "") || "";
  const subtitle = bodyParagraphs.find(text => /^Focus:/i.test(text))?.replace(/^Focus:\s*/i, "") || "Read, reflect, and carry truth into the week.";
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
  const audioUrl = !draftPreview && !preview ? `/api/v1/public/churches/${encodeURIComponent(slug)}/studies/${encodeURIComponent(study.id)}/audio` : undefined;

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
  const sections = payload.blocks?.length ? payload.blocks.map(block=>[`block-${block.id}`,block.title]) : [["begin", "Begin"], ["scripture", "Scripture"], ["reflection", "Reflection"], ["questions", "Consider"], ...(enhanced ? [["application", "Application"]] : []), ["prayer", "Prayer"]];

  const narrationSteps = audioUrl ? studyNarrationSteps(payload) : [];
  const listening = <details className="study-listening" open>
    <summary>Listen to this study</summary>
    {audioUrl && narrationSteps.length
      ? <MixedStudyAudio key={study.id} audioUrl={audioUrl} steps={narrationSteps} onVideoChange={setNarrationVideo} />
      : <StudyAudio audioUrl={audioUrl} studyId={study.id} storageId={enhanced ? storageId : undefined} />}
  </details>;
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
  return <main ref={root} id="main" className={`study-page rooted-study-reader${enhanced ? " study-page-enhanced" : ""}`}>
    <section className="study-hero"><div className="study-hero-inner">
      <Link onClick={event=>{if(draftPreview)event.preventDefault();}} className="back-button" href={`${churchPath}${preview ? "?preview=figma" : ""}`}><svg aria-hidden="true" className="arrow-left" viewBox="0 0 24 24" fill="none"><path d="M5 12H19M14 7L19 12L14 17" /></svg>This week’s studies</Link>
      <div className="study-title-row"><div><p className="eyebrow mint">{draftPreview?"Draft preview":"Published study"}{date && ` · ${date}`}</p><h1>{payload.title}</h1><p className="study-subtitle">{subtitle}</p></div>
        {(minutes || listeningMinutes) && <div className="reading-time"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M4 5.5C6.8 4.3 9.5 4.8 12 7v12c-2.5-2.2-5.2-2.7-8-1.5v-12ZM20 5.5c-2.8-1.2-5.5-.7-8 1.5v12c2.5-2.2 5.2-2.7 8-1.5v-12Z" /></svg><span>Take your time{minutes && <strong>{minutes} minute read</strong>}{listeningMinutes && <small>{listeningMinutes} min listen · estimate</small>}</span></div>}
      </div>{payload.image && <figure className="study-illustration"><img src={imageUrl??`/api/v1/public/churches/${encodeURIComponent(slug)}/studies/${encodeURIComponent(study.id)}/image`} alt={payload.image.altText} loading="lazy" /><figcaption>{payload.image.altText}</figcaption></figure>}{!enhanced && listening}</div>{!enhanced && <div className="study-progress" />}
    </section>
    <div className="study-navigation-bar">{navigation}</div>
    <div className="study-layout">
      {enhanced ? <aside className="study-reader-sidebar" aria-label="Study tools">
        <div className="study-reader-toolbar" role="group" aria-label="Reading and listening controls">
          {listening}
          <StudyReadingPlace key={storageId} root={root} storageId={storageId} />
        </div>
          <div className="study-reference-panel">
            {cardVerse && <figure className="study-primary-verse"><blockquote>{cardVerse.text}</blockquote><figcaption>{cardVerse.reference} · KJV 1769</figcaption></figure>}
            <StudyScripture references={references} />
            {enhanced.shareAllowed && <StudySharing key={storageId} churchName={enhanced.churchName} title={payload.title} origin={enhanced.origin} path={studyPath} verse={cardVerse} />}
          </div>
      </aside> : null}
      <article className="study-article">
        {payload.blocks?.length ? payload.blocks.map(block=>{
          const text = memoryVerseText(block.text, memoryVerses, block.title);
          return <section key={block.id} id={`block-${block.id}`} data-study-section tabIndex={-1} className={block.type==='scripture'?'scripture-card':block.type==='discussion'?'questions-card':''}>
          {block.type==='video_segment' ? <>
            <h2>{block.title}</h2>
            <StudyText text={block.text}/>
            {block.video ? <StudyVideoPlayer {...block.video} title={block.title} draftPreview={draftPreview} guided={narrationVideo?.blockId === block.id ? narrationVideo : undefined}/> : <p>This video is currently unavailable. You can continue reading the study.</p>}
          </> : <>
            <p className="chapter-label">{block.title}</p>{block.type==='scripture'&&reading&&text===block.text&&block.text.split('\n').some(reference=>reference.trim()===reading.reference)?<>{paragraphs(block.text)}<blockquote>{scripture}</blockquote></>:<><StudyText text={text}/>{block.quiz&&<StudyQuiz quiz={block.quiz}/ >}{block.matching&&<StudyMatching matching={block.matching}/>}</>}
          </>}
        </section>;}) : <><section id="begin" tabIndex={-1} data-study-section><p className="chapter-label">Begin in stillness</p><p className="opening-copy">Before you read, take a breath. Set down the unfinished work of the day. Ask God to make you attentive to the words you need.</p></section>
        <section id="scripture" tabIndex={-1} className="scripture-card" data-study-section><div className="scripture-heading"><p>Today’s scripture</p><span>{reading?`${reading.reference} · KJV 1769`:scriptureReference || "Read with your church"}</span></div><blockquote>{scripture}</blockquote></section>
        <section id="reflection" tabIndex={-1} data-study-section><p className="chapter-label">The words that remain</p><h2>Where we place our hope shapes how we live.</h2>{formattedBody===bodyReflection ? paragraphs(bodyReflection) : <StudyText text={formattedBody}/>} {paragraphs(reflection)}</section>
        <section id="questions" tabIndex={-1} className="questions-card" data-study-section><p className="chapter-label">Pause and consider</p><h2>Make space for an honest answer.</h2><ol>{payload.discussionQuestion.split(/\n\s*\n/).filter(Boolean).map((question, index) => <li key={index}><span>{String(index + 1).padStart(2, "0")}</span><p>{question}</p></li>)}</ol></section>


        <section className="application-section" id={enhanced ? "application" : undefined} data-study-section={enhanced ? "" : undefined} tabIndex={-1}><p className="chapter-label">For the week ahead</p><h2>Put it into practice.</h2>{paragraphs(payload.application)}</section>
        <section id="prayer" tabIndex={-1} className="prayer-section" data-study-section><Mark className="prayer-mark" /><p className="chapter-label">A prayer to carry</p><blockquote>{prayer}</blockquote></section></>}
        {payload.quiz&&!payload.blocks?.some(block=>block.quiz)&&<StudyQuiz quiz={payload.quiz} />}{payload.matching&&!payload.blocks?.some(block=>block.matching)&&<StudyMatching matching={payload.matching} />}{!draftPreview&&<div className="study-finish"><div><p className="eyebrow">For the week ahead</p><h2 aria-live="polite">{completed ? "Study completed." : "Carry it with you."}</h2><p>{completed ? "Come back whenever you need to revisit this reflection." : "Mark this study complete when you’re ready."}</p>{storageError && <p role="status">{storageError}</p>}</div><button type="button" className={completed ? "complete-button done" : "complete-button"} aria-pressed={completed} onClick={() => { const next = !completed; setCompleted(next); try { localStorage.setItem(key, String(next)); setStorageError(""); } catch { setStorageError("Your completion is saved for this visit only."); } }}><span className="check">{completed ? "✓" : ""}</span>{completed ? "Completed" : "Mark as complete"}</button></div>}
        {!preview && <div className="study-community"><PublicStudyActions key={`${study.churchId}:${study.id}`} publicationId={study.id} slug={slug} /></div>}
      </article>
    </div>
  </main>;
}
