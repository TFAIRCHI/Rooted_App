import Link from "next/link";
import { MarketingFrame } from "../marketing-frame";
import { ProductShowcase } from "./showcase";
import { perspectives, screenUrl } from "./workflows";
import "./platform-tour.css";

export function HowItWorks() {
  return <MarketingFrame>
    <main id="main" className="wrap platform-tour" tabIndex={-1}>
      <div className="tour-intro">
        <div>
          <p className="eyebrow">A look inside Rooted Together</p>
          <h1>One platform.<br />An entire week of <em>discipleship.</em></h1>
        </div>
        <p>See how your team can carry Sunday’s teaching into the week, from the church workspace to a study your congregation can read on a phone.</p>
      </div>
      <div id="product-tour">
        <ProductShowcase />
        <noscript>
          <style>{".tour-showcase { display: none }"}</style>
          <section className="tour-static" aria-label="Product demonstrations">
            <p>Captured in the Rooted Together application with fictional church data.</p>
            {perspectives.map(({ id, label, heading, description, steps }) => <article key={id}>
              <p className="eyebrow">{label}</p>
              <h2>{heading}</h2>
              <p>{description}</p>
              <ol>{steps.map(step => <li key={step.image}>
                <a href={screenUrl(step)}>{step.label}</a><p>{step.explanation}</p>
              </li>)}</ol>
            </article>)}
          </section>
        </noscript>
      </div>
      <aside className="tour-next" aria-labelledby="tour-next-title">
        <div>
          <h2 id="tour-next-title">What could your church carry into the week?</h2>
          <p>Read a sample study or get started with your church.</p>
        </div>
        <div className="tour-actions">
          <Link className="button" href="/get-started">Get started with your church</Link>
          <Link className="button secondary" href="/sample-study">Read a sample study</Link>
        </div>
      </aside>
    </main>
  </MarketingFrame>;
}
