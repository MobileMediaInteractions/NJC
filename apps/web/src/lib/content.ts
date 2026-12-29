import { cache } from "react";
import { and, desc, eq, gte, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { stories } from "@harborline/backend/schema";
import type { Story } from "@/lib/types";
import {
  legacyPublicBylineSnapshot,
  publicStoryAuthor,
} from "@/lib/pseudonyms";
import { readStoryPresentation } from "@/lib/story-presentation";
import { publicSearchLikePattern } from "@/lib/public-search";
import { publishDueStories } from "@/lib/scheduled-publication";

const DEFAULT_STORY_IMAGE = "/assets/editorial/v1/garden-state-engraving.png";

export function normalizeStory(row: typeof stories.$inferSelect): Story {
  const publicByline =
    row.publicBylineSnapshot ??
    legacyPublicBylineSnapshot({ authorSnapshot: row.authorSnapshot });

  const authors = row.publicBylinesSnapshot.length
    ? row.publicBylinesSnapshot.map((byline, index) =>
        publicStoryAuthor(`${row.id}-${index}`, byline),
      )
    : [publicStoryAuthor(row.id, publicByline)];
  const editorialImage = row.imageKind === "ai_placeholder" ? null : row.imageUrl;

  return {
    id: row.id,
    slug: row.slug,
    headline: row.headline,
    dek: row.dek,
    body: row.body,
    richBody: row.richBody as unknown as Story["richBody"],
    whyItMatters: row.whyItMatters ?? undefined,
    publicNoteType: row.publicNoteType ?? undefined,
    publicNote: row.publicNote ?? undefined,
    category: row.categorySlug,
    categoryLabel: row.categoryLabel,
    location: row.location,
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    readingMinutes: row.readingMinutes,
    image: editorialImage ?? DEFAULT_STORY_IMAGE,
    imageAlt: editorialImage ? row.imageAlt ?? "Middlesex County news" : "New Jersey outline illustration",
    author: authors[0]!,
    authors,
    tags: row.tags,
    seoTitle: row.seoTitle ?? undefined,
    seoDescription: row.seoDescription ?? undefined,
    canonicalUrl: row.canonicalUrl ?? undefined,
    noIndex: row.noIndex,
    status: row.status,
    isBreaking: row.isBreaking,
    isLive: row.isLive,
    isExclusive: row.isExclusive,
    isDeveloping: row.isDeveloping,
    videoUrl: row.videoUrl ?? undefined,
    presentation: readStoryPresentation(row.presentation),
  };
}

export type PublishedStoryIndexEntry = Pick<
  Story,
  "slug" | "headline" | "publishedAt" | "updatedAt" | "noIndex"
>;

export async function getPublishedStoryIndex(options?: {
  limit?: number;
  since?: Date;
}): Promise<PublishedStoryIndexEntry[]> {
  const limit = Math.min(options?.limit ?? 50_000, 50_000);

  if (!hasDatabase()) {
    return [];
  }

  try {
    await publishDueStories();
    const conditions = [
      eq(stories.status, "published"),
      eq(stories.noIndex, false),
      or(isNull(stories.canonicalUrl), eq(stories.canonicalUrl, ""))!,
    ];
    if (options?.since) conditions.push(gte(stories.publishedAt, options.since));
    const rows = await getDb()
      .select({
        slug: stories.slug,
        headline: stories.headline,
        publishedAt: stories.publishedAt,
        createdAt: stories.createdAt,
        updatedAt: stories.updatedAt,
        noIndex: stories.noIndex,
      })
      .from(stories)
      .where(and(...conditions))
      .orderBy(desc(stories.publishedAt))
      .limit(limit);

    return rows.map((row) => ({
      slug: row.slug,
      headline: row.headline,
      publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      noIndex: row.noIndex,
    }));
  } catch (error) {
    console.error("Published story index lookup failed", error);
    return [];
  }
}

export async function getPublishedStories(options?: {
  category?: string;
  excludeNoIndex?: boolean;
  limit?: number;
  query?: string;
}): Promise<Story[]> {
  const limit = Math.min(options?.limit ?? 24, 100);

  if (!hasDatabase()) {
    return [];
  }

  try {
    await publishDueStories();
    const conditions = [eq(stories.status, "published")];
    if (options?.excludeNoIndex) {
      conditions.push(eq(stories.noIndex, false));
    }
    if (options?.category) {
      conditions.push(eq(stories.categorySlug, options.category));
    }
    if (options?.query) {
      const pattern = publicSearchLikePattern(options.query);
      conditions.push(
        or(
          ilike(stories.headline, pattern),
          ilike(stories.dek, pattern),
          ilike(stories.location, pattern),
          ilike(stories.categoryLabel, pattern),
          ilike(sql`${stories.tags}::text`, pattern),
          ilike(sql`${stories.publicBylineSnapshot}::text`, pattern),
          ilike(sql`${stories.publicBylinesSnapshot}::text`, pattern),
        )!,
      );
    }

    const rows = await getDb()
      .select()
      .from(stories)
      .where(and(...conditions))
      .orderBy(desc(stories.publishedAt))
      .limit(limit);

    return rows.map(normalizeStory);
  } catch (error) {
    console.error("Published stories lookup failed", error);
    return [];
  }
}

export async function getPublishedStoriesByIds(ids: string[]): Promise<Story[]> {
  if (!ids.length || !hasDatabase()) return [];
  try {
    const rows = await getDb()
      .select()
      .from(stories)
      .where(and(eq(stories.status, "published"), inArray(stories.id, ids)))
      .limit(ids.length);
    return rows.map(normalizeStory);
  } catch (error) {
    console.error("Requested published stories lookup failed", error);
    return [];
  }
}

/** Newest published stories that carry their own audio report. */
export const getAudioStories = cache(async (limit = 40): Promise<Story[]> => {
  if (!hasDatabase()) return [];
  try {
    const rows = await getDb()
      .select()
      .from(stories)
      .where(and(eq(stories.status, "published"), sql`${stories.presentation} ->> 'audioUrl' is not null`))
      .orderBy(desc(stories.publishedAt))
      .limit(limit);
    return rows.map(normalizeStory).filter((story) => story.presentation?.audioUrl);
  } catch (error) {
    console.error("Audio stories lookup failed", error);
    return [];
  }
});

export async function getStoryBySlug(slug: string): Promise<Story | null> {
  if (!hasDatabase()) {
    return null;
  }

  try {
    await publishDueStories();
    const [row] = await getDb()
      .select()
      .from(stories)
      .where(and(eq(stories.slug, slug), eq(stories.status, "published")))
      .limit(1);

    return row ? normalizeStory(row) : null;
  } catch (error) {
    console.error("Published story lookup failed", error);
    return null;
  }
}

export function getCategoryLabel(slug: string) {
  const labels: Record<string, string> = {
    local: "Middlesex County",
    middlesex: "Middlesex County",
    statehouse: "Statehouse Desk",
    "public-square": "Public Square",
    opinion: "Garden State Forum",
    "jersey-laurels": "Jersey Laurels",
    weather: "Weather",
    investigates: "Courier Watch",
    sports: "Jersey Gridiron & Court",
    culture: "Life in Middlesex",
  };
  return labels[slug] ?? slug.replaceAll("-", " ");
}
