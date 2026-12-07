"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { api, type Session } from "../lib/api";
import { clearRecoveries } from "../lib/drafts";
import { contributorSignIn } from "../lib/sign-in";
import { StudyReaderShell } from "./study-reader-shell";

export function MemberNavigation({ slug, churchName, logoUrl, markUrl, children }: {
  slug: string;
  churchName: string;
  logoUrl: string | null;
  markUrl: string | null;
  children: ReactNode;
}) {
  const segment = useSelectedLayoutSegment();
  const searchParams = useSearchParams();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Session>("/auth/session").then(result => setSession(result.data)).catch(() => setSession(null)); }, []);
  async function logout() { if (!session) return; try { await api("/auth/logout", { method: "POST", csrf: session.csrfToken }); clearRecoveries(); window.location.assign(`/c/${slug}`); } catch { setError("Could not sign out. Please try again."); } }
  const church = session?.churches.find(item => item.slug === slug);
  const contributor = church?.contributorAccess || church?.capabilities.includes('workspace:read');
  const workspacePath = `/dashboard?church=${church?.id ?? ''}`;
  const accountActions = <>
    {contributor && <a className="inline-link" href={session?.access === "member" ? contributorSignIn(workspacePath) : workspacePath}>Contributor workspace</a>}
    {session && <button className="text-button" onClick={() => void logout()}>Sign out</button>}
    {error && <span role="alert">{error}</span>}
  </>;
  const home = `/c/${encodeURIComponent(slug)}`;
  if (segment === "studies") {
    const designPreview = process.env.NODE_ENV === "development" && searchParams.get("preview") === "figma";
    return <StudyReaderShell churchName={churchName} logoUrl={markUrl}
      homeHref={home + (designPreview ? "?preview=figma" : "")}
      studiesHref={home + (designPreview ? "?all=1&preview=figma" : "?all=1") + "#previous-studies"}
      account={session && <details className="study-account-menu"><summary>Account</summary><div>{accountActions}</div></details>}>
      {children}
    </StudyReaderShell>;
  }
  return <>
    <header className="member-navigation"><Link href={home} className="brand">Rooted</Link><span className="member-navigation-name">{churchName}</span>{logoUrl && <img className="member-navigation-logo" src={logoUrl} alt={`${churchName} logo`} />}<div className="actions"><Link className="inline-link" href={home}>Church studies</Link>{accountActions}</div></header>
    {logoUrl && <div className="member-brand-banner"><img src={logoUrl} alt={`${churchName} logo`} /><span>{churchName}</span></div>}
    {children}
  </>;
}
