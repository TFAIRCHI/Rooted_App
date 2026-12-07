import Link from "next/link";
import { MarketingFrame } from "../marketing-frame";
import { LegacyMarketingLinks } from "../marketing-interactions";
import { LivingExperience } from "./living-experience";
import "./living-home.css";

export function MarketingHome() {
  return <MarketingFrame>
    <main id="main" className="living-home" tabIndex={-1}>
      <LegacyMarketingLinks />
      <LivingExperience>
        <section className="living-hero wrap" aria-labelledby="home-heading">
          <div className="living-hero-copy">
            <p className="eyebrow">The Church Engagement &amp; Discipleship Platform</p>
            <h1 id="home-heading">Grow your church.<br /><em>Deepen their faith.</em></h1>
            <p className="living-lede">Extend your ministry beyond Sunday, strengthen congregational connections, and cultivate a church deeply rooted in God’s Word.</p>
            <div className="living-actions">
              <Link className="button" href="/get-started">Get started with your church</Link>
              <Link className="button secondary" href="/how-it-works">Explore the platform</Link>
            </div>
            <p className="living-member">Here to read? <Link href="/find-church">Find your church</Link></p>
          </div>
          <figure className="living-tree">
            <div className="living-stage living-tree-stage" data-living-view="tree">
              {/* The still and the canvas share the same composition and reserved space. */}
              <img className="living-poster" src="/living-home/tree.webp" srcSet="/living-home/tree-small.webp 490w, /living-home/tree.webp 891w" sizes="(max-width: 680px) min(100vw - 40px, 460px), (max-width: 1100px) 50vw, 595px" alt="" width={891} height={856} fetchPriority="high" />
            </div>
            <figcaption>One seed. Deep roots. A flourishing church.</figcaption>
          </figure>
        </section>
      </LivingExperience>
      <aside className="home-trail wrap" aria-label="Explore Rooted">
        <span>A little time.<br /><em>A shared direction.</em></span>
        {[["WHY ROOTED", "Explore the Five Pillars", "/why-rooted"], ["THE EXPERIENCE", "Take a look inside", "/how-it-works"], ["THE RHYTHM", "Why four days?", "/power-of-four"]].map(([label, text, href]) =>
          <Link key={href} href={href}><small>{label}</small>{text}<span aria-hidden="true">↗</span></Link>,
        )}
      </aside>
    </main>
  </MarketingFrame>;
}
