import Link from "next/link";
import { MarketingFrame } from "../marketing-frame";
import { LivingExperience } from "./living-experience";
import { FivePillars } from "./pillars";
import "./living-home.css";

export function WhyRooted() {
  return <MarketingFrame>
    <main id="main" className="living-home why-rooted" tabIndex={-1}>
      <LivingExperience><FivePillars /></LivingExperience>
      <aside className="wrap rooted-next" aria-labelledby="rooted-next-title">
        <div>
          <h2 id="rooted-next-title">Bring Sunday into the week.</h2>
          <p>See how your church can turn its teaching into a study your congregation can return to.</p>
        </div>
        <div className="living-actions">
          <Link className="button" href="/how-it-works">Explore the platform</Link>
          <Link className="button secondary" href="/get-started">Get started</Link>
        </div>
      </aside>
    </main>
  </MarketingFrame>;
}
