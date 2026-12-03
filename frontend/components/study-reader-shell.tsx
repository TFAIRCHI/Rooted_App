import Link from "next/link";
import type { ReactNode } from "react";

const icons = {
  Back: "M20 12H4m6-6-6 6 6 6",
  Home: "m3 10 9-7 9 7v10h-6v-6H9v6H3z",
  Studies: "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14",
};

export function StudyReaderShell({ churchName, logoUrl, homeHref, studiesHref, account, children }: {
  churchName: string;
  logoUrl?: string | null;
  homeHref?: string;
  studiesHref?: string;
  account?: ReactNode;
  children: ReactNode;
}) {
  const destinations = [
    { label: "Back", href: homeHref },
    { label: "Home", href: homeHref },
    { label: "Studies", href: studiesHref },
  ] as const;
  const links = destinations.map(({ label, href }) => {
    const content = <><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[label]} /></svg>{label}</>;
    return href
      ? <Link key={label} href={href} aria-current={label === "Studies" ? "true" : undefined}>{content}</Link>
      : <span key={label} data-active={label === "Studies" || undefined}>{content}</span>;
  });
  const mark = logoUrl ? <img src={logoUrl} alt="" /> : <span>{churchName.trim().charAt(0).toUpperCase()}</span>;

  return <div className="study-shell">
    <aside className="study-site-rail">
      <div className="study-site-mark" aria-hidden="true">{mark}</div>
      <nav aria-label="Church navigation">{links}</nav>
    </aside>
    <header className="study-masthead">
      <details className="study-site-menu">
        <summary aria-label="Church menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </summary>
        <nav aria-label="Church navigation">{links}</nav>
      </details>
      <span className="study-church-name">{churchName}</span>
      <div className="study-masthead-mark" aria-hidden="true">{mark}</div>
      {account && <div className="study-masthead-actions">{account}</div>}
    </header>
    <div className="member-study-root">{children}</div>
    <footer className="study-site-footer"><span>{churchName}</span><span>Powered by Rooted Together</span></footer>
  </div>;
}
