"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { legacyMarketingFragments } from "../../lib/marketing";

export function LegacyMarketingLinks() {
  const router = useRouter();
  useEffect(() => {
    const forward = () => {
      const target = Object.hasOwn(legacyMarketingFragments, window.location.hash) ? legacyMarketingFragments[window.location.hash] : undefined;
      if (target) router.replace(target);
    };
    forward();
    window.addEventListener("hashchange", forward);
    return () => window.removeEventListener("hashchange", forward);
  }, [router]);
  return null;
}

// Read only a named public fragment; no account/query routing is involved.
function usePublicFragment(select: (hash: string) => void) {
  const selectRef = useRef(select);
  useEffect(() => { selectRef.current = select; });
  useEffect(() => {
    const sync = () => selectRef.current(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
}

const prompts = {
  simple: { request: "Help us prepare four studies on John 15:1–8 for next week. Focus on remaining in Christ.", response: "Which audience and dates do you have in mind? What would you like readers to carry into their week?", plan: "Read the passage · Explore the context · Reflect together · Put it into practice" },
  notes: { request: "Our sermon notes focus on abiding in Christ rather than striving alone. Help us carry that theme into the week.", response: "What should readers take away from these notes, and which audience and dates should we plan for?", plan: "Stay connected · Depend on Christ · Share the fruit · Take one faithful step" },
};

export function CowriterExample() {
  const [prompt, setPrompt] = useState<keyof typeof prompts>("simple");
  usePublicFragment(hash => { if (hash === "#sermon-notes") setPrompt("notes"); else if (hash === "#simple-request") setPrompt("simple"); });
  const current = prompts[prompt];
  return <div className="conversation" id="example-co-writer" tabIndex={-1}>
    <span className="fragment-target" id="simple-request" /><span className="fragment-target" id="sermon-notes" />
    <div className="conversation-head"><svg viewBox="0 0 32 36" aria-hidden="true"><path d="M16 34V17C4 17 2 7 2 7c12-2 14 10 14 10C16 5 25 1 30 2c0 12-14 15-14 15" fill="currentColor" /></svg><div><strong>Rooted co-writer</strong><span>Illustrative conversation</span></div></div>
    <div className="conversation-body"><div className="choice-row" role="group" aria-label="Choose an example request"><button type="button" aria-pressed={prompt === "simple"} onClick={() => setPrompt("simple")}>Simple request</button><button type="button" aria-pressed={prompt === "notes"} onClick={() => setPrompt("notes")}>With sermon notes</button></div>
      <div aria-live="polite"><p className="chat-request">{current.request}</p><div className="chat-response">{current.response}<small className="plan-label">EXAMPLE PLAN · AFTER AGREEING ON THE DIRECTION</small><strong>{current.plan}</strong><p>Confirm each day before it becomes a saved draft.</p></div></div>
    </div>
  </div>;
}

export function TrustQuestion() {
  const details = useRef<HTMLDetailsElement>(null);
  usePublicFragment(hash => { if (hash === "#trust" && details.current) details.current.open = true; });
  return <details ref={details} id="trust"><summary>Who decides what members see?<span aria-hidden="true">+</span></summary><p>Your church’s authorized team manages review and publication. An AI draft is not automatically a published study. Your church’s workspace and member experience remain distinct from other churches.</p></details>;
}
