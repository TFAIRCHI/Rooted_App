import type { CSSProperties, ReactNode } from "react";
import type { PublishedHomeResponseV1 } from "../lib/generated/contracts";
import type { Publication } from "../lib/member-server";
import { publishedStudyDate as publishedDate, publishedStudyListeningMinutes, publishedStudyReadingMinutes, publishedStudyReferences } from "../lib/published-study-metadata";
import s from "./member-home-v2.module.css";

export type MemberHomePreview = Pick<PublishedHomeResponseV1, "church" | "theme"> & {
  schemaVersion: 1;
  preview: true;
  appearance: NonNullable<PublishedHomeResponseV1["homepage"]["appearance"]>;
};
export type MemberHomeStudy = Pick<Publication, "id" | "payload" | "publishedAt">;
export type MemberHomeV2Props = {
  home: PublishedHomeResponseV1 | MemberHomePreview;
  studies: readonly MemberHomeStudy[];
  preview?: boolean;
  showAll?: boolean;
  archiveQuery?: string;
  state?: "ready" | "loading" | "error";
  retryHref?: string;
};

export function memberHomeThemeStyle(theme: PublishedHomeResponseV1["theme"]): CSSProperties {
  return Object.fromEntries(Object.entries(theme.tokens).map(([name, value]) => [
    `--theme-${name.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`)}`, value,
  ])) as CSSProperties;
}

function Landscape() {
  return <svg viewBox="0 0 500 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="500" height="300" fill="#e2e9d8"/><circle cx="365" cy="67" r="33" fill="#f6efd1"/><path d="M0 178 90 100 168 157 267 80 410 161 500 115V300H0Z" fill="#acbfa4"/><path d="m0 222 120-69 123 72 133-80 124 59v96H0Z" fill="#8da784"/><path d="m0 270 135-58 126 57 112-44 127 52v23H0Z" fill="#698e68"/><path d="m480 300-80-49-90-3-40-35" fill="none" stroke="#d3d8b7" strokeWidth="11"/></svg>;
}

function ReadLink({ href, preview, secondary, children }: { href: string; preview: boolean; secondary?: boolean; children: ReactNode }) {
  const className = secondary ? s.secondary : s.primary;
  return preview ? <span className={`${className} ${s.previewLink}`}>{children}<small>Preview</small></span> : <a className={className} href={href}>{children}<span aria-hidden="true">↗</span></a>;
}

function studySummary(study: MemberHomeStudy) {
  const text = (study.payload.reflection || study.payload.application || study.payload.body || "").replace(/\s+/g, " ").trim();
  return text.length > 240 ? `${text.slice(0, 237).trimEnd()}…` : text;
}

function StudyPassages({ study, enhanced }: { study: MemberHomeStudy; enhanced: boolean }) {
  const references = enhanced ? publishedStudyReferences(study.payload) : study.payload.references ?? [];
  if (!references.length) return null;
  const [primary, ...related] = references;
  return enhanced ? <><span>{primary}</span>{related.length > 0 && <details><summary>Related passages</summary><span>{related.join(" · ")}</span></details>}</> : <span>{references.join(" · ")}</span>;
}

/** Content only: the parent shell owns the single church header, main landmark and footer. */
export function MemberHomeV2({ home, studies, preview = false, showAll = false, archiveQuery = "", state = "ready", retryHref }: MemberHomeV2Props) {
  const isPreview = preview || "preview" in home;
  const appearance = "preview" in home ? home.appearance : home.homepage.appearance;
  const enhanced = !isPreview && "homepage" in home && home.homepage.availability.modules.studyReader;
  const ordered = [...studies].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || (enhanced ? b.id.localeCompare(a.id) : a.id.localeCompare(b.id)));
  const [latest, ...previous] = ordered;
  const baseHref = `/c/${encodeURIComponent(home.church.slug)}`;
  const query = enhanced ? archiveQuery.trim().toLowerCase() : "";
  const filtered = query ? previous.filter(study => [study.payload.title, ...publishedStudyReferences(study.payload)].some(text => text.toLowerCase().includes(query))) : previous;
  const archive = showAll || query ? filtered : filtered.slice(0, 2);
  const latestMinutes = latest ? publishedStudyReadingMinutes(latest.payload) : null;
  const latestListening = enhanced && latest ? publishedStudyListeningMinutes(latest.payload) : null;
  const studyHref = (study: MemberHomeStudy) => `${baseHref}/studies/${encodeURIComponent(study.id)}`;
  const rootClass = `${s.home} ${appearance?.typeface === "sansSerif" ? s.sans : ""} ${appearance?.template === "quiet" ? s.quiet : ""}`;
  return <div className={rootClass} style={memberHomeThemeStyle(home.theme)} data-preview={isPreview || undefined}>
    {!appearance || state !== "ready" ? <section className={s.state} aria-live="polite" aria-busy={state === "loading"}>
      <p className={s.eyebrow}>{state === "loading" ? "One moment" : state === "error" ? "Please try again" : "Church studies"}</p>
      <h1>{state === "loading" ? "Loading your church’s studies" : state === "error" ? "Studies couldn’t be loaded" : "This homepage is not available yet"}</h1>
      <p>{state === "loading" ? "Published studies will appear when loading finishes." : state === "error" ? "Please reload this page to try again." : "You can return to your church’s published studies."}</p>
      {!isPreview && <a className={s.primary} href={retryHref ?? baseHref}>{state === "error" ? "Try again" : "Return to church studies"}</a>}
    </section> : <>
      <section className={s.hero}>
        <div className={s.heroCopy}><p className={s.eyebrow}>Rooted in the Word. Growing together.</p><h1>{appearance.welcome.heading === "A faithful next step, every day." ? <>A faithful next step,<br/><em>every day.</em></> : appearance.welcome.heading}</h1>{appearance.welcome.body && <p className={s.welcome}>{appearance.welcome.body}</p>}{latest && <div className={s.actions}><ReadLink href={studyHref(latest)} preview={isPreview}>Begin the latest study</ReadLink><ReadLink href={studyHref(latest)} preview={isPreview} secondary>Listen to the study</ReadLink></div>}</div>
        <div className={s.featureArt}><Landscape/><div className={s.artCaption}>A little room<br/><em>for the Word.</em></div></div>
      </section>
      <div className={s.content}>
        <div className={s.homeGrid}>
          <section className={`${s.card} ${s.latest}`} aria-label="The latest study">
            <div className={s.row}><span className={s.badge}>The latest study</span>{latest && publishedDate(latest.publishedAt, home.church.timeZone) && <time className={s.muted} dateTime={latest.publishedAt}>{publishedDate(latest.publishedAt, home.church.timeZone)}</time>}</div>
            {latest ? <><h2>{latest.payload.title}</h2><div className={s.meta}><StudyPassages study={latest} enhanced={enhanced} />{latestMinutes && <span>{latestMinutes} min read · estimate</span>}{latestListening && <span>{latestListening} min listen · estimate</span>}</div>{studySummary(latest) && <p className={s.excerpt}>{studySummary(latest)}</p>}<div className={s.actions}><ReadLink href={studyHref(latest)} preview={isPreview}>Read this study</ReadLink><ReadLink href={studyHref(latest)} preview={isPreview} secondary>Read &amp; listen</ReadLink></div></> : <><h2>A quiet beginning.</h2><p>Published studies will appear here after your church’s review.</p></>}
          </section>
          <aside className={`${s.card} ${s.quietCard}`}><p className={s.eyebrow}>At your own pace</p><h2>Make space.<br/> Stay awhile.</h2><p>Read the passage, pause with the reflection, and carry one thought into your day.</p>{latest && <p className={s.listenHelp}>Audio controls are in the study reader. Choose play when you’re ready to listen.</p>}</aside>
        </div>
        <section id="previous-studies" className={s.archive} aria-label="Previous studies"><div className={s.sectionHead}><div><p className={s.eyebrow}>Keep exploring</p><h2>Previous studies</h2></div>{previous.length > 2 && (isPreview ? <span className={s.muted}>View all studies · Preview</span> : <a className={s.archiveLink} href={`${baseHref}?all=1#previous-studies`}>View all studies <span aria-hidden="true">↗</span></a>)}</div>{enhanced && previous.length > 0 && <form action={`${baseHref}#previous-studies`} className={s.archiveSearch}><input type="hidden" name="all" value="1" /><label>Search previous studies<input type="search" name="q" defaultValue={archiveQuery} maxLength={120} placeholder="Title or Scripture passage" /></label><button type="submit">Search</button>{query && <a href={`${baseHref}?all=1#previous-studies`}>Clear search</a>}</form>}<div className={s.archiveGrid}>{archive.map(study => {
          const minutes = enhanced ? publishedStudyReadingMinutes(study.payload) : null;
          const listening = enhanced ? publishedStudyListeningMinutes(study.payload) : null;
          const date = publishedDate(study.publishedAt, home.church.timeZone);
          return <article className={s.archiveCard} key={study.id}><div className={s.meta}>{date && <time dateTime={study.publishedAt}>{date}</time>}<StudyPassages study={study} enhanced={enhanced} />{minutes && <span>{minutes} min read · estimate</span>}{listening && <span>{listening} min listen · estimate</span>}</div><h3>{study.payload.title}</h3><ReadLink href={studyHref(study)} preview={isPreview} secondary>Read study</ReadLink></article>;
        })}</div>{!archive.length && <p className={s.muted}>{query ? "No previous studies match your search." : "Earlier studies will appear here as more are published."}</p>}</section>
      </div>
    </>}
  </div>;
}

export function MemberChurchFooter({ churchName, typeface = "editorial" }: { churchName: string; typeface?: "editorial" | "sansSerif" }) {
  return <div className={`${s.shell} ${typeface === "sansSerif" ? s.sans : ""}`}><footer className={s.footer}><strong>{churchName}</strong><span>Powered by Rooted Together</span></footer></div>;
}
