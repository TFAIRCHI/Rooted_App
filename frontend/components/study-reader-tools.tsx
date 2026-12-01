"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export type StudyReference = {
  reference: string;
  verses: { number: number; text: string }[] | null;
};

type ReadingPlace = { section: string };

function readingSections(root: HTMLElement | null) {
  return Array.from(root?.querySelectorAll<HTMLElement>("[data-study-section]") ?? []);
}

function mobileToolbarBounds(element: HTMLElement | null) {
  const toolbar = element?.closest(".study-reader-toolbar");
  if (!toolbar || getComputedStyle(toolbar).position !== "sticky") return null;
  const bounds = toolbar.getBoundingClientRect();
  return bounds.width > window.innerWidth / 2 ? bounds : null;
}

function readingLine(bottom = 0) {
  return Math.max(window.innerHeight * 0.25, bottom + 20);
}

export function StudyReadingPlace({ root, storageId }: { root: RefObject<HTMLElement | null>; storageId: string }) {
  const [saved, setSaved] = useState<ReadingPlace | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const key = `rooted:reading-place:public:${storageId}`;
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const value: Partial<ReadingPlace> | null = JSON.parse(localStorage.getItem(key) ?? "null");
      const section = value?.section;
      if (typeof section === "string" && readingSections(root.current).some(item => item.id === section)) {
        setSaved({ section });
      }
    } catch { /* Reading is available without storage. */ }

    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const items = readingSections(root.current);
        const first = items[0]?.getBoundingClientRect();
        const last = items.at(-1)?.getBoundingClientRect();
        if (first && last && last.bottom > first.top) {
          const line = readingLine(mobileToolbarBounds(toolbar.current)?.bottom);
          setProgress(Math.round(100 * Math.max(0, Math.min(1, (line - first.top) / (last.bottom - first.top)))));
        }
      });
    };
    const page = root.current;
    const controls = toolbar.current?.closest<HTMLElement>(".study-reader-toolbar");
    const measure = () => {
      if (!controls || !page) return;
      const compact = window.matchMedia("(max-width: 760px)").matches;
      // Keep sufficient reading space in landscape and with enlarged text.
      controls.toggleAttribute("data-unpinned", compact && controls.offsetHeight > window.innerHeight / 2);
      const inset = compact && getComputedStyle(controls).position === "sticky" ? controls.offsetHeight + 12 : 16;
      page.style.setProperty("--study-focus-inset", `${inset}px`);
      update();
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (controls) observer?.observe(controls);
    const revealFocus: EventListener = event => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.closest(".study-article")) return;
      window.requestAnimationFrame(() => {
        const bounds = mobileToolbarBounds(toolbar.current);
        if (document.activeElement === target && bounds && target.getBoundingClientRect().top < bounds.bottom + 8) {
          target.scrollIntoView({ block: "start", behavior: "instant" });
        }
      });
    };
    page?.addEventListener("focusin", revealFocus);
    measure();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
      page?.removeEventListener("focusin", revealFocus);
      observer?.disconnect();
    };
  }, [key, root]);

  function save() {
    const line = readingLine(mobileToolbarBounds(toolbar.current)?.bottom);
    const sections = readingSections(root.current);
    const section = sections.findLast(item => item.getBoundingClientRect().top <= line) ?? sections[0];
    if (!section) return;
    const value = { section: section.id };
    setSaved(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStatus("Reading place saved in this browser.");
    } catch {
      setStatus("Reading place saved for this visit.");
    }
  }

  function resume() {
    const section = readingSections(root.current).find(item => item.id === saved?.section);
    if (!section || !saved) return;
    setStatus("Returned to your saved reading place.");
    window.requestAnimationFrame(() => {
      const viewportInset = mobileToolbarBounds(toolbar.current)?.height ?? 0;
      section.focus({ preventScroll: true });
      section.ownerDocument.defaultView?.scrollTo({
        top: window.scrollY + section.getBoundingClientRect().top - viewportInset - 16,
        behavior: "instant",
      });
    });
  }

  return <div className="study-reading-place" ref={toolbar}>
    <div className="study-reader-actions">
      <button type="button" onClick={save}>Save my place</button>
      {saved && <button type="button" onClick={resume}>Resume reading</button>}
    </div>
    <progress max={100} value={progress} aria-label="Position in study reading" />
    <p className="study-reading-status" role="status">{status}</p>
  </div>;
}

function Passage({ reference, primary }: { reference: StudyReference; primary?: boolean }) {
  return <details className="study-passage">
    <summary>{reference.reference}{primary && <small> · Primary passage</small>}</summary>
    {reference.verses?.length ? <div className="study-passage-text">
      <p className="study-edition">KJV 1769</p>
      <blockquote>{reference.verses.map(verse => <p key={verse.number}><sup>{verse.number}</sup> {verse.text}</p>)}</blockquote>
    </div> : <p className="study-passage-text">Passage text is unavailable here. You can look up this reference in your Bible.</p>}
  </details>;
}

export function StudyScripture({ references }: { references: StudyReference[] }) {
  const [primary, ...related] = references;
  if (!primary) return null;
  return <div className="study-scripture-tools" role="group" aria-label="Scripture references">
    <Passage reference={primary} primary />
    {related.length > 0 && <details className="study-related-passages">
      <summary>Related Scripture ({related.length})</summary>
      {related.map(reference => <Passage key={reference.reference} reference={reference} />)}
    </details>}
  </div>;
}

export function StudySharing({ churchName, title, origin, path, verse }: {
  churchName: string;
  title: string;
  origin?: string;
  path: string;
  verse?: { reference: string; text: string };
}) {
  const [url, setUrl] = useState(origin ? `${origin}${path}` : "");
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(false);

  function resolveUrl() {
    return `${origin ?? window.location.origin}${path}`;
  }

  function shareText(link: string) {
    return verse
      ? `${churchName}\n${verse.text}\n${verse.reference} · KJV 1769\n${link}`
      : `${churchName}\n${title}\n${link}`;
  }

  async function copy() {
    const link = resolveUrl();
    setUrl(link);
    try {
      await navigator.clipboard.writeText(shareText(link));
      setStatus(verse ? "Verse card text copied." : "Study details copied.");
      setManual(false);
    } catch {
      setManual(true);
      setStatus("Select and copy the share text below.");
    }
  }

  async function share() {
    const link = resolveUrl();
    setUrl(link);
    if (typeof navigator.share !== "function") {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: `${title} · ${churchName}`, text: shareText(link) });
      setStatus("");
      setManual(false);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copy();
    }
  }

  return <details className="study-sharing">
    <summary onClick={() => setUrl(resolveUrl())}>{verse ? "Share a verse card" : "Share this study"}</summary>
    <figure className="study-share-card">
      <p>{churchName}</p>
      {verse ? <><blockquote>{verse.text}</blockquote><figcaption>{verse.reference} · KJV 1769</figcaption></> : <figcaption>{title}</figcaption>}
      <a href={url || path}>{url || "Open this study"}</a>
    </figure>
    <div className="study-reader-actions">
      <button type="button" onClick={() => void share()}>Share</button>
      <button type="button" onClick={() => void copy()}>{verse ? "Copy card text" : "Copy study details"}</button>
    </div>
    <p className="study-share-status" role="status">{status}</p>
    {manual && <label className="study-share-manual">Share text<textarea readOnly value={shareText(url)} onFocus={event => event.currentTarget.select()} /></label>}
  </details>;
}
