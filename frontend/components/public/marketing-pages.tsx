import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingAction, MarketingFrame, MarketingIntro } from "./marketing-frame";
import { CowriterExample, TrustQuestion } from "./marketing-interactions";

function Page({ children }: { children: ReactNode }) { return <MarketingFrame><main id="main" className="wrap" tabIndex={-1}>{children}</main></MarketingFrame>; }

export function AICowriter() {
  return <Page><MarketingIntro eyebrow="HELPFUL AI. HUMAN DIRECTION." title={<>A little input.<br />A helpful head start.</>}>Start with a passage, sermon notes, or an upcoming outline. Shape a plan, then refine the study in your church’s voice.</MarketingIntro><a className="text-link page-shortcut" href="#example-co-writer">See the co-writer example ↓</a>
    <section className="ai-layout"><div className="ai-benefits"><article><h2>Less starting from scratch.</h2><p>Get help planning the week and drafting Scripture reflections, questions, and practical responses.</p></article><article><h2>More of your pastor’s message.</h2><p>Give the co-writer the teaching and context you want your church to explore.</p></article><div className="safeguard"><span aria-hidden="true">✓</span><div><strong>Your church stays in charge.</strong><p>Confirm each day before saving its editable draft. Review Scripture, teaching, and wording before publishing.</p></div></div><details className="context-details"><summary>How is our church’s context kept?<span aria-hidden="true">+</span></summary><p>Conversations stay scoped to your account and church. Your team agrees on the focus, notes, audience, and dates before creating studies.</p></details></div><CowriterExample /></section>
  </Page>;
}

export function PowerOfFour() {
  return <Page><MarketingIntro eyebrow="THE RHYTHM BEHIND ROOTED" title={<>Four days in the Word.<br /><em>Possibilities beyond Sunday.</em></>}>A steady invitation to return to Scripture: read, reflect, talk about it, and take one next step.</MarketingIntro>
    <section className="power-layout"><div className="four-days" aria-label="An illustrative four-day Scripture rhythm">{[["Return", "Meet the passage."], ["Explore", "Go a little deeper."], ["Reflect", "Bring it home."], ["Practice", "Live one next step."]].map(([title, text], index) => <article key={title}><span>0{index + 1}</span><h2>{title}</h2><p>{text}</p></article>)}</div><div className="research-panel" id="research-source" tabIndex={-1}><p className="eyebrow">BIBLE ENGAGEMENT RESEARCH</p><h2>Why encourage four days?</h2><p>The Center for Bible Engagement (CBE) reports that Scripture engagement four or more days a week is associated with higher odds of:</p><dl className="statistics">{[["Giving financially to a church", "+416%"], ["Sharing faith", "+228%"], ["Discipling others", "+231%"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="research-limit">Survey associations, not measured Rooted results or guaranteed outcomes. These describe reported odds, not percentage increases in giving amounts.</p><p className="research-limit engagement-note">Engagement includes considering and responding to Scripture. Four app visits alone do not measure it. CBE is cited as a research source, not a Rooted partner.</p><a className="text-link" href="https://www.odbm.org/en/center-for-bible-engagement/blog/bible-engagement-and-the-power-of-4-a-key-to-spiritual-growth" target="_blank" rel="noopener noreferrer">Read the CBE research <span className="sr-only">(opens in a new tab)</span>↗</a></div></section>
  </Page>;
}

function Question({ title, children }: { title: string; children: ReactNode }) { return <details><summary>{title}<span aria-hidden="true">+</span></summary><p>{children}</p></details>; }

export function Questions() {
  return <Page><MarketingIntro eyebrow="A FEW PRACTICAL ANSWERS" title="Made for your church’s real week.">Choose a question for more detail. The essentials stay in view.</MarketingIntro><section className="questions-layout"><div className="faqs">
    <Question title="Can we prepare before a sermon happens?">Yes. Start with an upcoming teaching outline or passage, then prepare studies that help your people anticipate the message.</Question>
    <Question title="How does AI help?">The co-writer helps plan and draft from your context. Confirm the plan and each day before saving editable drafts. Your team reviews Scripture, teaching, and wording before publication. Conversations stay scoped to your account and church. <Link href="/ai-co-writer">See an example →</Link></Question>
    <Question title="Do we need a study every day?">No. Choose a rhythm that fits your church. Four days is an invitation to regular Scripture engagement, not a requirement.</Question>
    <TrustQuestion />
    <Question title="What does Rooted cost?">We’re finalizing plan options. You’ll see clear pricing before choosing any paid plan.</Question>
    <Question title="What if I’m a member, not a church leader?">Use your church’s link or invitation to find its reading space. <Link href="/find-church">Find your church →</Link></Question>
    </div><aside className="question-card"><p className="eyebrow">SEE IT FOR YOURSELF</p><h2>A little time.<br />A place to begin.</h2><p>Explore a short sample study without an account.</p><MarketingAction href="/sample-study">Read a sample</MarketingAction><Link className="text-link" href="/get-started">Find your next step →</Link></aside></section></Page>;
}
