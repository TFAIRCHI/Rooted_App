"use client";

import Link from "next/link";
import { useContext, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { PillarSelection } from "./living-experience";

const pillars = [
  {
    id: "connection",
    label: "Connection",
    heading: "Build a more connected and engaged congregation.",
    description: "Extend your church’s reach beyond Sunday morning by engaging members throughout the week. Strengthen their connection to your ministry, foster a sense of belonging, and encourage participation in the life of your church.",
    benefits: ["Increased congregational engagement", "Improved membership retention", "Stronger congregational relationships", "Greater church participation"],
  },
  {
    id: "biblical-understanding",
    label: "Biblical Understanding",
    heading: "Close the biblical knowledge gap within your congregation.",
    description: "Reinforce your church’s teaching through customized Bible studies, Scripture reading, and questions members can return to during the week. Help people understand God’s Word more deeply while staying grounded in your church’s theology and pastoral direction.",
    benefits: ["Increased biblical literacy", "Greater retention of Sunday teachings", "Stronger theological alignment", "Development of future ministry leaders"],
  },
  {
    id: "spiritual-transformation",
    label: "Spiritual Transformation",
    heading: "Cultivate a spiritually active, generous, and growing congregation.",
    description: "Encourage consistent Scripture engagement and build habits that extend beyond the walls of your church. Rooted Together supports the kinds of engagement associated with generosity, evangelism, discipleship, and spiritual maturity.",
    benefits: ["Encouragement of stewardship and generosity", "Opportunities for evangelism and organic church growth", "Increased involvement in discipleship", "A spiritually mature congregation"],
  },
  {
    id: "practical-application",
    label: "Practical Application",
    heading: "Turn Sunday teachings into everyday action.",
    description: "Make space for people to reflect, discuss, and act on what they read. Give them practical ways to live out their faith with their families, at work, in their communities, and through your church’s ministries.",
    benefits: ["More opportunities to volunteer", "Greater community outreach", "Stronger small-group engagement", "A congregation actively living out its faith"],
  },
  {
    id: "accessible-discipleship",
    label: "Accessible Discipleship",
    heading: "Expand your ministry without expanding your workload.",
    description: "Reach members throughout the week with AI-assisted studies your church directs and reviews. Schedule approved studies for publication in your church’s reading space so people can participate when it suits them.",
    benefits: ["Reduced administrative workload", "Discipleship programs that can grow", "Greater accessibility for prospective and existing members", "More ministry reach without proportional staffing costs"],
  },
] as const;

// Fallback positions use the same composition as the live camera.
const stillTips = [[9.04, 54.06], [29.03, 81.92], [52.28, 87.16], [75.47, 71.62], [89.88, 45.83]];

export function FivePillars() {
  const { selected, select } = useContext(PillarSelection);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % pillars.length; break;
      case "ArrowLeft": next = (index + pillars.length - 1) % pillars.length; break;
      case "Home": next = 0; break;
      case "End": next = pillars.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  }

  return <section id="five-pillars" className="living-pillars" aria-labelledby="pillars-heading">
    <div className="wrap">
      <div className="pillar-intro">
        <p className="eyebrow">The Five Pillars</p>
        <h1 id="pillars-heading">A stronger church begins<br className="pillar-heading-break" /> with <em>deeper roots.</em></h1>
        <p>Five pillars. One mission. A congregation increasingly rooted in Christ.</p>
      </div>
      <div className="pillar-tabs" role="tablist" aria-label="Five Pillars">
        {pillars.map((pillar, index) => <button
          key={pillar.id}
          type="button"
          role="tab"
          id={`pillar-tab-${pillar.id}`}
          aria-selected={index === selected}
          aria-controls={`pillar-panel-${pillar.id}`}
          tabIndex={index === selected ? 0 : -1}
          ref={button => { tabs.current[index] = button; }}
          onClick={() => select(index)}
          onKeyDown={event => navigate(event, index)}
        ><span aria-hidden="true">{index + 1}</span>{pillar.label}</button>)}
      </div>
      <div className="pillar-layout">
        <div className="living-stage living-root-stage" data-living-view="roots" aria-hidden="true">
          <img className="living-poster" src={`/living-home/roots-${selected + 1}.webp`} alt="" width={970} height={582} loading="lazy" />
          {stillTips.map(([left, top], index) => <span
            className="pillar-tip"
            data-root-tip={index}
            data-active={index === selected}
            key={index}
            style={{ "--still-tip-left": `${left}%`, "--still-tip-top": `${top}%` } as CSSProperties}
          >{index + 1}</span>)}
        </div>
        <div className="pillar-panels">
          {pillars.map((pillar, index) => <article
            key={pillar.id}
            id={`pillar-panel-${pillar.id}`}
            role="tabpanel"
            aria-labelledby={`pillar-tab-${pillar.id}`}
            className="pillar-panel"
            data-active={index === selected}
            tabIndex={index === selected ? 0 : undefined}
          >
            <p className="pillar-category">{pillar.label}</p>
            <h3>{pillar.heading}</h3>
            <p className="pillar-description">{pillar.description}</p>
            <h4>What this can support</h4>
            <ul>{pillar.benefits.map(benefit => <li key={benefit}>{benefit}</li>)}</ul>
            {pillar.id === "spiritual-transformation" && <div className="pillar-research">
              <p>The Center for Bible Engagement survey reports associations and changes in odds for people who engage with Scripture four or more days a week. It did not measure Rooted Together outcomes or establish how giving or membership would change.</p>
              <Link href="/power-of-four#research-source">Explore the Power of Four research</Link>
            </div>}
          </article>)}
        </div>
      </div>
    </div>
    <noscript><style>{`
      .living-pillars .pillar-tabs { display: none; }
      .living-pillars .pillar-panels { display: block; }
      .living-pillars .pillar-panel[data-active] { visibility: visible; }
      .living-pillars .pillar-panel + .pillar-panel { margin-top: 2rem; }
    `}</style></noscript>
  </section>;
}
