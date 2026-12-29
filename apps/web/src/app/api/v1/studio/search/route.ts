import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { liveEvents, mediaAssets, premiumContent, stories, storyPackages } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { canPublishStory } from "@/lib/story-workflow";

export const dynamic = "force-dynamic";
const input = z.object({ q: z.string().trim().max(120).default(""), scope: z.enum(["all", "published-stories", "live"]).default("all") });
export type StudioSearchResult = { kind: "story" | "title" | "live" | "package" | "media"; id: string; title: string; detail: string; href: string };

export async function GET(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer) return NextResponse.json({ error: { code: "unauthorized", message: "Newsroom sign-in required" } }, { status: 401 });
  if (!hasDatabase()) return NextResponse.json({ error: { code: "service_not_configured", message: "The newsroom database is not connected" } }, { status: 503 });
  const parsed = input.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid_query", message: "Shorten the search" } }, { status: 400 });
  const { q, scope } = parsed.data;
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const db = getDb();
  const all = scope === "all" && q.length >= 2;
  const publisher = canPublishStory(viewer.role);
  try {
    const [storyRows, titleRows, liveRows, packageRows, mediaRows] = await Promise.all([
      scope === "published-stories" || all ? db.select({ id: stories.id, title: stories.headline, status: stories.status, section: stories.categoryLabel }).from(stories)
        .where(and(scope === "published-stories" ? eq(stories.status, "published") : undefined, q ? or(ilike(stories.headline, like), ilike(stories.slug, like)) : undefined))
        .orderBy(desc(scope === "published-stories" ? stories.publishedAt : stories.updatedAt)).limit(scope === "all" ? 8 : 12) : [],
      all ? db.select({ id: premiumContent.id, title: premiumContent.title, status: premiumContent.status, type: premiumContent.kind }).from(premiumContent).where(ilike(premiumContent.title, like)).orderBy(desc(premiumContent.updatedAt)).limit(6) : [],
      (all || scope === "live") && viewer.role !== "contributor" ? db.select({ id: liveEvents.id, title: liveEvents.title, status: liveEvents.status }).from(liveEvents).where(q ? ilike(liveEvents.title, like) : undefined).orderBy(desc(liveEvents.updatedAt)).limit(6) : [],
      all && publisher ? db.select({ id: storyPackages.id, title: storyPackages.title, status: storyPackages.status }).from(storyPackages).where(ilike(storyPackages.title, like)).orderBy(desc(storyPackages.updatedAt)).limit(4) : [],
      all ? db.select({ id: mediaAssets.id, title: mediaAssets.filename, type: mediaAssets.mimeType }).from(mediaAssets).where(and(ilike(mediaAssets.filename, like), isNull(mediaAssets.deletedAt))).orderBy(desc(mediaAssets.createdAt)).limit(4) : [],
    ]);
    const data: StudioSearchResult[] = [
      ...storyRows.map((row) => ({ kind: "story" as const, id: row.id, title: row.title, detail: `${row.status === "review" ? "Submitted" : row.status[0]!.toUpperCase() + row.status.slice(1)}, ${row.section}`, href: `/studio/stories/${row.id}` })),
      ...titleRows.map((row) => ({ kind: "title" as const, id: row.id, title: row.title, detail: `NJC+ ${row.type.replaceAll("_", " ")}, ${row.status}`, href: `/studio/njc-plus/content/${row.id}` })),
      ...liveRows.map((row) => ({ kind: "live" as const, id: row.id, title: row.title, detail: `Live coverage, ${row.status}`, href: "/studio/live" })),
      ...packageRows.map((row) => ({ kind: "package" as const, id: row.id, title: row.title, detail: `Story package, ${row.status}`, href: `/studio/packages/${row.id}` })),
      ...mediaRows.map((row) => ({ kind: "media" as const, id: row.id, title: row.title, detail: row.type, href: `/studio/media?q=${encodeURIComponent(row.title)}` })),
    ];
    return NextResponse.json({ data, meta: { apiVersion: "1" } }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    console.error("Studio search failed", error);
    return NextResponse.json({ error: { code: "search_failed", message: "Search is unavailable right now" } }, { status: 503 });
  }
}
