import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { analyticsDailyViews, stories } from "@harborline/backend/schema";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { StudioStoryTabs, type StudioStoryRow } from "@/components/studio/studio-story-tabs";
import { canDeleteStory, getStudioUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site";
import { canPublishStory } from "@/lib/story-workflow";
import { publicationDay } from "@/lib/traffic-analytics";

/** The queue lists stories; it must not load every article body to do so. */
const queueColumns = { id: stories.id, slug: stories.slug, headline: stories.headline, categoryLabel: stories.categoryLabel, authorId: stories.authorId, authorSnapshot: stories.authorSnapshot, status: stories.status, isActive: stories.isActive, updatedAt: stories.updatedAt };

export default async function StudioStoriesPage() {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  const showDeleteActions = canDeleteStory(viewer.role);
  const showReviewActions = canPublishStory(viewer.role);

  let databaseConnected = hasDatabase();
  let rows: Array<Pick<typeof stories.$inferSelect, keyof typeof queueColumns>> = [];
  let viewRows: Array<{ storySlug: string | null; views: number; views7d: number }> = [];
  if (databaseConnected) {
    const now = new Date();
    const sevenDayStart = new Date(now);
    sevenDayStart.setDate(sevenDayStart.getDate() - 6);
    const verifiedTraffic = and(
      eq(analyticsDailyViews.calculationVersion, 2),
      eq(analyticsDailyViews.qualityStatus, "verified"),
      eq(analyticsDailyViews.environment, "production"),
      isNotNull(analyticsDailyViews.storySlug),
    );
    const db = getDb();
    const [storiesResult, viewsResult] = await Promise.allSettled([
      db.select(queueColumns).from(stories).orderBy(desc(stories.updatedAt)).limit(1000),
      db
        .select({
          storySlug: analyticsDailyViews.storySlug,
          views: sql<number>`coalesce(sum(${analyticsDailyViews.views}), 0)::int`,
          views7d: sql<number>`coalesce(sum(${analyticsDailyViews.views}) filter (where ${analyticsDailyViews.day} >= ${publicationDay(sevenDayStart)}), 0)::int`,
        })
        .from(analyticsDailyViews)
        .where(verifiedTraffic)
        .groupBy(analyticsDailyViews.storySlug),
    ]);

    if (storiesResult.status === "fulfilled") {
      rows = storiesResult.value;
    } else {
      console.error("Studio stories lookup failed", storiesResult.reason);
      databaseConnected = false;
    }
    if (viewsResult.status === "fulfilled") {
      viewRows = viewsResult.value;
    } else {
      console.error("Studio story view lookup failed", viewsResult.reason);
    }
  }

  const viewsBySlug = new Map(viewRows.map((row) => [row.storySlug, row]));

  const storyRows: StudioStoryRow[] = rows.map((story) => ({
    id: story.id,
    slug: story.slug,
    headline: story.headline,
    categoryLabel: story.categoryLabel,
    ownerName: story.authorSnapshot?.name ?? "Unassigned",
    status: story.status,
    isActive: story.isActive,
    views: Math.max(0, Number(viewsBySlug.get(story.slug)?.views ?? 0)),
    views7d: Math.max(0, Number(viewsBySlug.get(story.slug)?.views7d ?? 0)),
    updatedLabel: formatUpdated(story.updatedAt),
    updatedAt: story.updatedAt.toISOString(),
    canEdit:
      story.status === "published"
        ? story.isActive &&
          (showReviewActions ||
            Boolean(viewer.databaseId && story.authorId === viewer.databaseId))
        : showReviewActions ||
          Boolean(viewer.databaseId && story.authorId === viewer.databaseId),
  }));

  return (
    <StudioShell viewer={viewer}>
      <div className="desk-head"><div><h1>Stories</h1></div></div>
      {databaseConnected
        ? <StudioStoryTabs rows={storyRows} canDelete={showDeleteActions} canReview={showReviewActions} />
        : <p className="desk-notice" data-tone="error">The newsroom database could not be reached, so stories cannot be listed. Nothing has been lost. Reload this page in a minute.</p>}
    </StudioShell>
  );
}

function formatUpdated(value: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone }).format(value);
}
