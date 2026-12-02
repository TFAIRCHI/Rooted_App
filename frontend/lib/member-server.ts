import { cookies } from "next/headers";
import type { MemoryVerseReadings } from "../../backend/contracts/study-memory-verses";
import { cache } from "react";
import type { ChurchTheme, Session } from "./api";
import type { ContentPayload, PublishedHomeResponseV1 } from "./generated/contracts";

type StudyBlock = NonNullable<ContentPayload["blocks"]>[number];
type ReaderBlock = Omit<StudyBlock, "video"> & {
  video?: Pick<NonNullable<StudyBlock["video"]>, "videoId" | "startSeconds" | "endSeconds">;
};

export type Publication = { id: string; churchId: string; contentId: string; payload: Pick<ContentPayload,"title"|"body"|"reflection"|"discussionQuestion"|"application"|"scriptureReading"|"quiz"|"matching"|"image"> & {references?:string[]; blocks?:ReaderBlock[]}; memoryVerses?:MemoryVerseReadings; publishedAt: string };

export async function memberFetch(path: string) {
  const cookieStore = await cookies();
  return fetch(`${process.env.BACKEND_URL ?? "http://127.0.0.1:4000"}/v1${path}`, { headers: { Cookie: cookieStore.toString(), Accept: "application/json" }, cache: "no-store" });
}

export async function publishedResource(slug: string, publicationId?: string): Promise<{ data: Publication | { items: Publication[] } | null; session: Session | null; churchId: string | null; theme: ChurchTheme | null; status: number }> {
  try {
    const sessionResponse = await memberFetch("/auth/session");
    const session: Session | null = sessionResponse.ok ? await sessionResponse.json() : null;
    const church = session?.churches.find(item => item.slug === slug);
    const suffix = publicationId ? `/studies/${encodeURIComponent(publicationId)}` : "/studies";
    const path = `/public/churches/${encodeURIComponent(slug)}${suffix}`;
    const [response, themeResponse] = await Promise.all([memberFetch(path), memberFetch(`/public/churches/${encodeURIComponent(slug)}/theme`)]);
    return { data: response.ok ? await response.json() : null, session, churchId: church?.id ?? null, theme: themeResponse.ok ? await themeResponse.json() : null, status: response.status >= 500 ? 503 : response.status };
  } catch { return { data: null, session: null, churchId: null, theme: null, status: 503 }; }
}

// React cache is request-scoped: no cookie, tenant or draft data is shared across requests.
export const memberHomepageResource = cache(async (slug: string): Promise<PublishedHomeResponseV1 | null> => {
  try {
    const response = await memberFetch(`/public/churches/${encodeURIComponent(slug)}/member-v2/homepage`);
    return response.ok ? await response.json() as PublishedHomeResponseV1 : null;
  } catch { return null; }
});

export const studyExperienceResource = cache(async (slug: string, id: string): Promise<{
  churchName: string;
  timeZone: string;
  references: { reference: string; verses: { number: number; text: string }[] | null }[];
  shareAllowed: boolean;
} | null> => {
  try {
    const response = await memberFetch(`/public/churches/${encodeURIComponent(slug)}/studies/${encodeURIComponent(id)}/experience`);
    return response.ok ? await response.json() : null;
  } catch { return null; }
});
