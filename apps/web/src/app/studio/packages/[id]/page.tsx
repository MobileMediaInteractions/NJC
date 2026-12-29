import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { liveEvents, stories, storyPackageItems, storyPackages } from "@harborline/backend/schema";
import { StoryPackageEditor } from "@/components/studio/story-package-editor";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { getStudioUser } from "@/lib/auth";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "Story package" };

export default async function PackagePage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  if (!canPublishStory(viewer.role) || !hasDatabase()) notFound();
  const { id } = await params;
  const basePath = (await headers()).get("host")?.startsWith("studio.") ? "/packages" : "/studio/packages";
  if (id === "new") {
    return <StudioShell viewer={viewer}><Head title="New package" /><StoryPackageEditor id={null} revision={1} basePath={basePath} initial={{ title: "", slug: "", summary: "", status: "draft", items: [] }} /></StudioShell>;
  }
  if (!z.uuid().safeParse(id).success) notFound();
  const [entry] = await getDb().select().from(storyPackages).where(eq(storyPackages.id, id)).limit(1);
  if (!entry) notFound();
  const rows = await getDb().select({ item: storyPackageItems, headline: stories.headline, storyStatus: stories.status, liveTitle: liveEvents.title })
    .from(storyPackageItems).leftJoin(stories, eq(storyPackageItems.storyId, stories.id)).leftJoin(liveEvents, eq(storyPackageItems.liveEventId, liveEvents.id))
    .where(eq(storyPackageItems.packageId, id)).orderBy(asc(storyPackageItems.position));
  return (
    <StudioShell viewer={viewer}>
      <Head title={entry.title} />
      <StoryPackageEditor
        key={entry.revision}
        id={entry.id}
        revision={entry.revision}
        basePath={basePath}
        initial={{
          title: entry.title, slug: entry.slug, summary: entry.summary, status: entry.status as "draft" | "published" | "archived",
          items: rows.map((row) => ({ kind: row.item.storyId ? "story" as const : "live" as const, id: (row.item.storyId ?? row.item.liveEventId)!, title: row.headline ?? row.liveTitle ?? "Untitled", note: row.item.note ?? "", hidden: row.storyStatus && row.storyStatus !== "published" ? "Hidden from readers until this story is published." : undefined })),
        }}
      />
    </StudioShell>
  );
}

function Head({ title }: { title: string }) {
  return <div className="desk-head"><div><p><Link href="/studio/packages" className="underline">All packages</Link></p><h1>{title}</h1></div></div>;
}
