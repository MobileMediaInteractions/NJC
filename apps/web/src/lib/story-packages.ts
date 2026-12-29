import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { liveEvents, stories, storyPackageItems, storyPackages } from "@harborline/backend/schema";
import type { Story } from "@harborline/contracts";
import { normalizeStory } from "@/lib/content";

export type PublicPackageItem =
  | { kind: "story"; story: Story; note: string | null }
  | { kind: "live"; slug: string; title: string; status: string; note: string | null };
export type PublicStoryPackage = { id: string; slug: string; title: string; summary: string; updatedAt: Date; items: PublicPackageItem[] };

const publicLiveStatuses = new Set(["scheduled", "live", "paused", "ended", "archived"]);

async function withItems(packages: Array<typeof storyPackages.$inferSelect>): Promise<PublicStoryPackage[]> {
  if (!packages.length) return [];
  const rows = await getDb()
    .select({ item: storyPackageItems, story: stories, live: liveEvents })
    .from(storyPackageItems)
    .leftJoin(stories, eq(storyPackageItems.storyId, stories.id))
    .leftJoin(liveEvents, eq(storyPackageItems.liveEventId, liveEvents.id))
    .where(inArray(storyPackageItems.packageId, packages.map((item) => item.id)))
    .orderBy(asc(storyPackageItems.position));
  return packages.map((entry) => ({
    id: entry.id, slug: entry.slug, title: entry.title, summary: entry.summary, updatedAt: entry.updatedAt,
    // Unpublished work stays invisible even when an editor has already placed it.
    items: rows.filter((row) => row.item.packageId === entry.id).flatMap((row): PublicPackageItem[] => {
      if (row.story?.status === "published") return [{ kind: "story", story: normalizeStory(row.story), note: row.item.note }];
      if (row.live && publicLiveStatuses.has(row.live.status)) return [{ kind: "live", slug: row.live.slug, title: row.live.title, status: row.live.status, note: row.item.note }];
      return [];
    }),
  }));
}

export async function getPackageForStory(storyId: string): Promise<PublicStoryPackage | null> {
  if (!hasDatabase()) return null;
  try {
    const rows = await getDb()
      .select({ entry: storyPackages })
      .from(storyPackages)
      .innerJoin(storyPackageItems, eq(storyPackageItems.packageId, storyPackages.id))
      .where(and(eq(storyPackageItems.storyId, storyId), eq(storyPackages.status, "published")))
      .orderBy(desc(storyPackages.updatedAt))
      .limit(1);
    const [result] = await withItems(rows.map((row) => row.entry));
    return result && result.items.length > 1 ? result : null;
  } catch (error) {
    console.error("Story package lookup failed", error);
    return null;
  }
}

export async function getPublicPackage(slug: string): Promise<PublicStoryPackage | null> {
  if (!hasDatabase()) return null;
  const rows = await getDb().select().from(storyPackages).where(and(eq(storyPackages.slug, slug), eq(storyPackages.status, "published"))).limit(1);
  const [result] = await withItems(rows);
  return result ?? null;
}
