import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent } from "@harborline/backend/schema";
import { NjcPlusContentEditor, type TitleStart } from "@/components/studio/njc-plus-content-editor";
import { getStudioUser } from "@/lib/auth";
import { premiumContentKinds } from "@/lib/njc-plus-contract";
import { getActivePlatformIntro } from "@/lib/njc-plus-preview";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "New title" };

const query = z.object({ parent: z.uuid(), kind: z.enum(premiumContentKinds), season: z.coerce.number().int().min(0).max(999).optional(), episode: z.coerce.number().int().min(0).max(9_999).optional() });

export default async function NewTitlePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const from = query.safeParse(await searchParams);
  const [options, platformIntro, [parent]] = await Promise.all([
    getNjcPlusEditorOptions(),
    getActivePlatformIntro(from.success ? from.data.kind : "video"),
    from.success && hasDatabase() ? getDb().select({ id: premiumContent.id, title: premiumContent.title }).from(premiumContent).where(eq(premiumContent.id, from.data.parent)).limit(1) : [],
  ]);
  const start: TitleStart | undefined = from.success && parent ? { parentId: parent.id, kind: from.data.kind, seasonNumber: from.data.season ?? null, episodeNumber: from.data.episode ?? null } : undefined;
  return (
    <>
      <div className="desk-head"><div><h1>{parent ? `New in ${parent.title}` : "New title"}</h1><p>Name it and choose a format to begin. Nothing is visible to viewers until it is published.</p></div></div>
      <NjcPlusContentEditor start={start} canPublish={canPublishStory(viewer.role)} canArchive={false} options={options} platformIntro={platformIntro} />
    </>
  );
}
