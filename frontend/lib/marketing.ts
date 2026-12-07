export const marketingPages = [
  { href: "/", label: "Home", title: "Church Engagement & Discipleship Platform", description: "Rooted Together helps churches extend ministry beyond Sunday, strengthen congregational connections, and cultivate a church deeply rooted in God’s Word." },
  { href: "/why-rooted", label: "Why Rooted", title: "A stronger church begins with deeper roots", description: "Explore five ways to strengthen connection, biblical understanding, spiritual growth, practical application, and access to discipleship." },
  { href: "/how-it-works", label: "How it works", title: "One platform. An entire week of discipleship.", description: "Explore real Rooted Together workflows for ministry groups, the member study reader, the AI Study Co-Writer, and scheduled publication." },
  { href: "/ai-co-writer", label: "AI Co-writer", title: "A little input. A helpful head start.", description: "Plan and draft Bible studies from your church’s teaching. Confirm each day, edit saved drafts, and review before publishing." },
  { href: "/power-of-four", label: "The Power of 4", title: "Four days in the Word", description: "Explore a regular Scripture rhythm and the Center for Bible Engagement research behind the invitation to return throughout the week." },
  { href: "/questions", label: "Questions", title: "Made for your church’s real week", description: "Answers about preparing Bible studies, AI assistance, human review, study schedules, pricing, and joining your church." },
] as const;

// Explicit public discovery list. Account, workspace, and church/member routes stay private.
export const publicDiscoveryPaths = [...marketingPages.map(page => page.href), "/get-started", "/sample-study"];

export const legacyMarketingFragments: Readonly<Record<string, string>> = {
  "#why-rooted": "/why-rooted",
  "#five-pillars": "/why-rooted#five-pillars",
  "#the-rooted-difference": "/why-rooted#five-pillars",
  "#your-week": "/how-it-works#product-tour",
  "#after-panel": "/how-it-works#product-tour",
  "#before-panel": "/how-it-works#product-tour",
  "#how-it-works": "/how-it-works",
  "#inside-rooted": "/how-it-works#product-tour",
  "#ai-co-writer": "/ai-co-writer",
  "#ai-simple-panel": "/ai-co-writer#simple-request",
  "#ai-detailed-panel": "/ai-co-writer#sermon-notes",
  "#power-of-four": "/power-of-four",
  "#cbe-research-note": "/power-of-four#research-source",
  "#questions": "/questions",
  "#trust": "/questions#trust",
};
