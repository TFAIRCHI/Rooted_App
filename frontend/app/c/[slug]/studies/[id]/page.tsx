import type { Metadata } from "next";
import { publicOrigin } from "../../../../../lib/public-metadata";
import { notFound } from "next/navigation";
import { publishedResource, memberHomepageResource, studyExperienceResource, type Publication } from "../../../../../lib/member-server";
import { MemberStudyReader } from "../../../../../components/member-study-reader";
import { MemberAccountControls } from "../../../../../components/member-navigation";
import { StudyReaderShell } from "../../../../../components/study-reader-shell";
import { Notice } from "../../../../../components/ui";
import { memberDesignExamples } from "../../../../../lib/member-design-preview";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string; id: string }> }): Promise<Metadata> {
  const { slug, id } = await params;
  const home = await memberHomepageResource(slug);
  if (!home?.homepage.published) return { title: "Rooted · Church study", robots: { index: false, follow: false } };
  const result = await publishedResource(slug, id);
  const study = result.data as Publication | null;
  const title = study?.payload?.title ?? "Church study";
  const origin = publicOrigin();
  return { title: { absolute: `${title} · ${home.church.churchName}` }, robots: { index: false, follow: false }, ...(home.theme.logoUrl ? { icons: { icon: home.theme.logoUrl.replace(/\/lockup$/, "/mark") } } : {}), ...(origin ? { metadataBase: new URL(origin), openGraph: { title: `${title} · ${home.church.churchName}`, ...(home.theme.logoUrl ? { images: [{ url: home.theme.logoUrl, alt: `${home.church.churchName} logo` }] } : {}) } } : {}) };
}

export default async function StudyPage({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { slug, id } = await params;
  const preview = process.env.NODE_ENV === "development" && (await searchParams).preview === "figma";
  const exampleId = preview && id.startsWith("figma-previous-");
  const result = await publishedResource(slug, exampleId ? undefined : id);
  const example = exampleId && result.data ? memberDesignExamples(result.churchId ?? "preview").find(item => item.id === id) : null;
  if (result.status === 404 || exampleId && !example) notFound();
  const study = example || (exampleId ? null : result.data as Publication | null);
  const [home, experience] = await Promise.all([
    memberHomepageResource(slug),
    study && !preview ? studyExperienceResource(slug, study.id) : null,
  ]);
  const churchName = home?.homepage.published ? home.church.churchName : result.theme?.churchName ?? result.session?.churches.find(church => church.slug === slug)?.name ?? "Your church";
  const logoUrl = (home?.homepage.published ? home.theme.logoUrl : result.theme?.logoUrl)?.replace(/\/lockup$/, "/mark");
  const homePath = `/c/${encodeURIComponent(slug)}`;
  return <StudyReaderShell churchName={churchName} logoUrl={logoUrl}
    homeHref={homePath + (preview ? "?preview=figma" : "")}
    studiesHref={homePath + (preview ? "?all=1&preview=figma" : "?all=1") + "#previous-studies"}
    account={<MemberAccountControls slug={slug} disclosure />}>
    {study ? <MemberStudyReader key={`${study.churchId}:${study.id}`} study={study} slug={slug} preview={preview} experience={experience ? { ...experience, origin: publicOrigin() } : undefined} /> : <main id="main" className="library-content unavailable-study">{result.status === 503 ? <Notice error>The published study service is unavailable. Please try again shortly.</Notice> : <section className="card"><h1>Study unavailable.</h1><p>Ask your church for its current public study link.</p></section>}</main>}
  </StudyReaderShell>;
}
