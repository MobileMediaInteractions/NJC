import { desc } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent } from "@harborline/backend/schema";
import { NjcPlusLibrary, type LibraryRow } from "@/components/studio/njc-plus-library";
import { Button } from "@/components/ui/button";
import { getStudioUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site";

export const metadata = { title: "NJC+ library" };

export default async function LibraryPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const records = hasDatabase() ? await getDb().select({
    id: premiumContent.id, slug: premiumContent.slug, title: premiumContent.title, kind: premiumContent.kind, status: premiumContent.status, parentId: premiumContent.parentId, season: premiumContent.seasonNumber, episode: premiumContent.episodeNumber,
    announced: premiumContent.announced, scheduledAt: premiumContent.scheduledAt, availableFrom: premiumContent.availableFrom, availableUntil: premiumContent.availableUntil, updatedAt: premiumContent.updatedAt,
  }).from(premiumContent).orderBy(desc(premiumContent.updatedAt)).limit(2_000) : [];
  const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: siteConfig.timezone });
  const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone });
  const now = new Date();
  const inside = new Map<string, number>();
  for (const record of records) if (record.parentId && record.status !== "archived") inside.set(record.parentId, (inside.get(record.parentId) ?? 0) + 1);
  const rows: LibraryRow[] = records.map((record) => ({
    id: record.id, slug: record.slug, title: record.title, kind: record.kind, status: record.status, parentId: record.parentId, episodes: inside.get(record.id) ?? 0,
    place: record.episode !== null ? `${record.season !== null ? `season ${record.season}, ` : ""}episode ${record.episode}` : "",
    note: record.status === "scheduled" && record.scheduledAt ? time.format(record.scheduledAt)
      : record.status === "published" && record.availableUntil && record.availableUntil <= now ? "No longer available"
        : record.status === "published" && record.availableFrom && record.availableFrom > now ? `From ${day.format(record.availableFrom)}`
          : record.announced && record.status !== "published" ? "Listed as coming soon" : "",
    changed: day.format(record.updatedAt), changedAt: record.updatedAt.toISOString(),
  }));
  return (
    <>
      <div className="desk-head"><div><h1>Library</h1><p>Every film, show, podcast, collection and piece of reporting on NJC+.</p></div><Button asChild><Link href="/studio/njc-plus/content/new">New title</Link></Button></div>
      <NjcPlusLibrary rows={rows} />
    </>
  );
}
