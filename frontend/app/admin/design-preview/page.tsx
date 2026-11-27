import type { Metadata } from "next";
import Link from "next/link";
import { memberFetch } from "../../../lib/member-server";
import { SimpleDesignGallery } from "../../../components/design-preview/simple-gallery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Development Preview Center | Rooted Together", robots: { index: false, follow: false } };
export default async function DesignPreviewPage() {
  let response: Response;
  try { response = await memberFetch("/admin/design-preview"); }
  catch { return <main><h1>Development preview unavailable</h1><p>The protected preview service could not be reached. Please try again later.</p></main>; }
  if (!response.ok) return <main style={{ maxWidth: 720, margin: "80px auto", padding: 24 }}><h1>Protected development workspace</h1><p>{response.status === 401 ? "Sign in with your authorized platform administrator account." : response.status === 403 ? "An explicit platform administrator grant and current verification are required." : "The protected preview service is unavailable."}</p><Link href="/api/v1/auth/login?access=contributor&returnTo=/admin/design-preview">Sign in and verify</Link></main>;
  return <main id="main-content"><SimpleDesignGallery/></main>;
}
