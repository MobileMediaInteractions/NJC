import "server-only";

import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { cache } from "react";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent, premiumPlaybackProgress, premiumWatchlist, stories } from "@harborline/backend/schema";
import { getOptionalAccountId } from "@/lib/auth";
import { filterPremiumContentByFlags, getPublishedPremiumContent } from "@/lib/njc-plus";
import { isUpcomingPremiumContent, type PremiumContentRecord } from "@/lib/njc-plus-contract";
import { plusCompanions, plusItem, type PlusItem, type PlusProgress } from "@/lib/njc-plus-item";

export type PlusSurface = { studioPreview: boolean; betaFeatureKeys: readonly string[] };

const loadRecords = cache(async (studioPreview: boolean) => getPublishedPremiumContent({ limit: 500, includeUnpublished: studioPreview }));

export type PlusCatalog = {
  /** Everything a viewer can open, episodes and extras included. */
  all: PlusItem[];
  /** One entry per programme: episodes and extras are reached through their parent. */
  titles: PlusItem[];
  byId: Map<string, PlusItem>;
  childrenOf: (id: string) => PlusItem[];
  /** What a title accompanies, and what accompanies it. Includes announced titles. */
  companionsOf: (item: PlusItem) => { to: PlusItem[]; pieces: PlusItem[] };
};

const loadAnnounced = cache(async () => {
  if (!hasDatabase()) return [];
  const rows = await getDb().select().from(premiumContent)
    .where(and(eq(premiumContent.announced, true), isNull(premiumContent.archivedAt), ne(premiumContent.status, "archived"))).limit(60);
  return rows.filter((row) => isUpcomingPremiumContent(row));
});

export async function loadPlusCatalog(surface: PlusSurface): Promise<PlusCatalog> {
  const [records, announced] = await Promise.all([loadRecords(surface.studioPreview), loadAnnounced()]);
  const waiting = new Set(announced.map((record) => record.id));
  const visible = surface.studioPreview
    ? records.filter((record) => record.status !== "archived")
    : await filterPremiumContentByFlags(records, { betaFeatureKeys: surface.betaFeatureKeys });
  const present = new Set(visible.map((record) => record.id));
  const children = new Map<string, PremiumContentRecord[]>();
  for (const record of visible) {
    if (record.parentId && (present.has(record.parentId) || waiting.has(record.parentId))) children.set(record.parentId, [...(children.get(record.parentId) ?? []), record]);
  }
  const all = visible.map((record) => plusItem(record, children.get(record.id), waiting.has(record.id)));
  const byId = new Map(all.map((item) => [item.id, item]));
  const known = [...all, ...(await loadComingSoon(surface)).filter((item) => !byId.has(item.id))];
  for (const item of all) item.companionTo = plusCompanions(item, known).to[0]?.title ?? null;
  return {
    all,
    byId,
    companionsOf: (item) => plusCompanions(item, known),
    // A trailer for something not out yet belongs on that title's page, not in the listings by itself.
    titles: all.filter((item) => !item.parentId || (!present.has(item.parentId) && !waiting.has(item.parentId))),
    childrenOf: (id) => (children.get(id) ?? [])
      .toSorted((left, right) => (left.seasonNumber ?? 0) - (right.seasonNumber ?? 0) || (left.episodeNumber ?? 9_999) - (right.episodeNumber ?? 9_999) || left.createdAt.getTime() - right.createdAt.getTime())
      .map((record) => byId.get(record.id)!),
  };
}

/** Titles the desk has chosen to announce. Carries no media, transcript or body. */
export async function loadComingSoon(surface: PlusSurface): Promise<PlusItem[]> {
  const [upcoming, records] = await Promise.all([loadAnnounced(), loadRecords(surface.studioPreview)]);
  const allowed = surface.studioPreview ? upcoming : await filterPremiumContentByFlags(upcoming, { betaFeatureKeys: surface.betaFeatureKeys });
  return allowed.map((row) => plusItem(row, records.filter((record) => record.parentId === row.id), true))
    .toSorted((left, right) => (left.arrivesAt ?? "9999").localeCompare(right.arrivesAt ?? "9999"));
}

export async function loadPlusProgress(): Promise<Map<string, PlusProgress>> {
  const userId = await getOptionalAccountId();
  if (!userId || !hasDatabase()) return new Map();
  const rows = await getDb().select().from(premiumPlaybackProgress).where(eq(premiumPlaybackProgress.userClerkId, userId)).orderBy(desc(premiumPlaybackProgress.updatedAt)).limit(200);
  return new Map(rows.map((row) => [row.contentId, { positionMs: row.positionMs, durationMs: row.durationMs, completed: row.completed, updatedAt: row.updatedAt.toISOString() }]));
}

export async function loadPlusList(): Promise<string[]> {
  const userId = await getOptionalAccountId();
  if (!userId || !hasDatabase()) return [];
  const rows = await getDb().select({ id: premiumWatchlist.contentId }).from(premiumWatchlist).where(eq(premiumWatchlist.userClerkId, userId)).orderBy(desc(premiumWatchlist.createdAt)).limit(500);
  return rows.map((row) => row.id);
}

/** Published Courier reporting the desk connected to a title. */
export async function loadConnectedStories(ids: string[] = []) {
  if (!ids.length || !hasDatabase()) return [];
  const rows = await getDb().select({ id: stories.id, slug: stories.slug, headline: stories.headline, dek: stories.dek, publishedAt: stories.publishedAt }).from(stories)
    .where(and(inArray(stories.id, ids), eq(stories.status, "published")));
  return ids.flatMap((id) => rows.find((row) => row.id === id) ?? []);
}

