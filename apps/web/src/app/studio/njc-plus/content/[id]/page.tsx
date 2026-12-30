import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent, premiumContentRevisions, stories } from "@harborline/backend/schema";
import { NjcPlusContentEditor } from "@/components/studio/njc-plus-content-editor";
import { getStudioUser } from "@/lib/auth";
import { premiumStatusLabel } from "@/lib/njc-plus-contract";
import { plusKindName } from "@/lib/njc-plus-item";
import { getActivePlatformIntro } from "@/lib/njc-plus-preview";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";
import { siteConfig } from "@/lib/site";
import { loadStaffNames } from "@/lib/staff-names";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "Edit title" };

export default async function EditTitlePage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const id = z.uuid().safeParse((await params).id);
  if (!hasDatabase() || !id.success) notFound();
  const db = getDb();
  const [[record], options, children, revisions, companions] = await Promise.all([
    db.select().from(premiumContent).where(eq(premiumContent.id, id.data)).limit(1),
    getNjcPlusEditorOptions(id.data),
    db.select({ id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, season: premiumContent.seasonNumber, episode: premiumContent.episodeNumber, status: premiumContent.status, presentation: premiumContent.presentation })
      .from(premiumContent).where(eq(premiumContent.parentId, id.data)).orderBy(asc(premiumContent.seasonNumber), asc(premiumContent.episodeNumber), asc(premiumContent.createdAt)),
    db.select().from(premiumContentRevisions).where(eq(premiumContentRevisions.contentId, id.data)).orderBy(desc(premiumContentRevisions.version)).limit(12),
    db.select({ id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, status: premiumContent.status }).from(premiumContent)
      .where(and(isNull(premiumContent.archivedAt), sql`${premiumContent.presentation}->'companionToIds' @> ${JSON.stringify([id.data])}::jsonb`)).orderBy(asc(premiumContent.createdAt)).limit(50),
  ]);
  if (!record) notFound();
  const platformIntro = await getActivePlatformIntro(record.kind, record.presentation.specialReport || record.isBreaking);
  const storyIds = record.presentation.storyIds ?? [];
  const [names, connected] = await Promise.all([
    loadStaffNames(revisions.map((revision) => revision.editorClerkId)),
    storyIds.length ? db.select({ id: stories.id, headline: stories.headline }).from(stories).where(inArray(stories.id, storyIds)) : [],
  ]);
  const time = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: siteConfig.timezone });
  return (
    <>
      <div className="desk-head"><div><h1>{record.title}</h1><p>{plusKindName(record.kind)}, last saved {time.format(record.updatedAt)}</p></div></div>
      <NjcPlusContentEditor
        key={record.id} initial={record} canPublish={canPublishStory(viewer.role)} canArchive={["admin", "editor"].includes(viewer.role)} options={options} platformIntro={platformIntro} episodes={children.map(({ presentation, ...child }) => ({ ...child, extraType: presentation.extraType ?? null }))}
        companions={companions.map((piece) => ({ id: piece.id, title: piece.title, detail: `${plusKindName(piece.kind)}, ${premiumStatusLabel(piece.status).toLowerCase()}` }))}
        storyTitles={Object.fromEntries(connected.map((story) => [story.id, story.headline]))}
        history={revisions.map((revision) => ({ version: revision.version, note: revisionNote(revision.note ?? ""), by: names.get(revision.editorClerkId) ?? "Former colleague", at: time.format(revision.createdAt), record: revision.snapshot }))}
      />
    </>
  );
}

/** Notes written by the server read "draft → review". */
function revisionNote(note: string) {
  const [from, to] = note.split(" → ");
  if (!to) return note || "Saved";
  return from === to ? "Saved changes" : `Moved to ${premiumStatusLabel(to).toLowerCase()}`;
}
