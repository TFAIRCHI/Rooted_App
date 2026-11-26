import type { Metadata } from "next";
import Link from "next/link";
import { memberFetch } from "../../../lib/member-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Development Preview Center | Rooted Together", robots: { index: false, follow: false } };
type Report = { version: string; title: string; gate: string; summary: string; safeguards: string[]; findings: string[]; next: string; designStatus: string; deploymentState: string; verifiedImplementationPercent: number; deployedCompletionPercent: number };
export default async function DesignPreviewPage() {
  let response: Response;
  try { response = await memberFetch("/admin/design-preview"); }
  catch { return <main><h1>Development preview unavailable</h1><p>The protected preview service could not be reached. Please try again later.</p></main>; }
  if (!response.ok) return <main style={{ maxWidth: 720, margin: "80px auto", padding: 24 }}><h1>Protected development workspace</h1><p>{response.status === 401 ? "Sign in with your authorized platform administrator account." : response.status === 403 ? "An explicit platform administrator grant and current verification are required." : "The protected preview service is unavailable."}</p><Link href="/api/v1/auth/login?access=contributor&returnTo=/admin/design-preview">Sign in and verify</Link></main>;
  const report: Report = await response.json();
  return <main style={{ maxWidth: 1120, margin: "48px auto", padding: 24 }}>
    <p>ROOTED TOGETHER · PLATFORM DEVELOPMENT</p><h1>{report.title}</h1><p>{report.summary}</p>
    <section aria-label="Release progress"><h2>{report.gate} · Discovery baseline</h2><p>Verified implementation: {report.verifiedImplementationPercent}% · Deployed completion: {report.deployedCompletionPercent}%</p><p>{report.deploymentState}</p><p>Preview version: <code>{report.version}</code></p></section>
    <section><h2>Discovery findings</h2><ul>{report.findings.map(item => <li key={item}>{item}</li>)}</ul></section>
    <section><h2>Isolation and access</h2><ul>{report.safeguards.map(item => <li key={item}>{item}</li>)}</ul></section>
    <section><h2>Design approval</h2><p>{report.designStatus}</p><p>{report.next}</p></section>
  </main>;
}
