import { and, count, countDistinct, desc, eq, gte, isNotNull, like, or, sql } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { analyticsDailyViews, premiumContent, premiumPlaybackProgress, premiumWatchlist } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { plusKindName } from "@/lib/njc-plus-item";

export const metadata = { title: "NJC+ analytics" };

const number = new Intl.NumberFormat("en-US");

export default async function NjcPlusAnalyticsPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const data = hasDatabase() ? await load() : null;
  return (
    <>
      <div className="desk-head"><div><h1>Analytics</h1><p>What signed-in people have opened, finished and saved. Page visits count only readers who allowed measurement.</p></div></div>
      {!data ? <p className="desk-notice" data-tone="error">The NJC+ library could not be reached.</p> : (
        <>
          <dl className="desk-facts">
            <div><dt>People who started something</dt><dd>{number.format(data.people)}</dd></div>
            <div><dt>In the last 28 days</dt><dd>{number.format(data.recentPeople)}</dd></div>
            <div><dt>Titles started</dt><dd>{number.format(data.starts)}</dd></div>
            <div><dt>Finished</dt><dd>{data.finished ? `${number.format(data.finished)}, ${Math.round(data.finished / data.starts * 100)}%` : "0"}</dd></div>
            <div><dt>Page visits, 28 days</dt><dd>{number.format(data.views)}</dd></div>
          </dl>
          <section className="desk-section">
            <header><h2>By title</h2></header>
            {data.titles.length ? (
              <div className="queue"><div className="queue__table"><table>
                <thead><tr><th scope="col">Title</th><th scope="col">Started by</th><th scope="col">Finished by</th><th scope="col">Typically reach</th><th scope="col">On a My List</th></tr></thead>
                <tbody>{data.titles.map((title) => (
                  <tr key={title.id}>
                    <td><Link href={`/studio/njc-plus/content/${title.id}`}>{title.title}</Link><small>{plusKindName(title.kind)}</small></td>
                    <td>{number.format(title.starts)}</td><td>{number.format(title.finished)}</td><td>{title.reach === null ? "" : `${title.reach}%`}</td><td>{number.format(title.saves)}</td>
                  </tr>
                ))}</tbody>
              </table></div></div>
            ) : <p className="desk-none">Nobody has started a title yet. Figures appear once testers or members begin watching and listening.</p>}
          </section>
        </>
      )}
    </>
  );
}

async function load() {
  const db = getDb();
  const since = new Date(Date.now() - 28 * 86_400_000);
  const progress = premiumPlaybackProgress;
  const [[people], [recent], [totals], [views], plays, saves] = await Promise.all([
    db.select({ value: countDistinct(progress.userClerkId) }).from(progress),
    db.select({ value: countDistinct(progress.userClerkId) }).from(progress).where(gte(progress.updatedAt, since)),
    db.select({ starts: count(), finished: sql<number>`count(*) filter (where ${progress.completed})::int` }).from(progress),
    db.select({ value: sql<number>`coalesce(sum(${analyticsDailyViews.views}), 0)::int` }).from(analyticsDailyViews)
      .where(and(gte(analyticsDailyViews.day, since.toISOString().slice(0, 10)), or(eq(analyticsDailyViews.pathname, "/plus"), like(analyticsDailyViews.pathname, "/plus/%")))),
    db.select({
      id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, starts: count(), finished: sql<number>`count(*) filter (where ${progress.completed})::int`,
      reach: sql<number | null>`round(100 * percentile_cont(0.5) within group (order by case when ${progress.completed} then 1 else least(1, ${progress.positionMs}::float / nullif(${progress.durationMs}, 0)) end))::int`,
    }).from(progress).innerJoin(premiumContent, eq(premiumContent.id, progress.contentId)).where(isNotNull(progress.contentId)).groupBy(premiumContent.id).orderBy(desc(count())).limit(50),
    db.select({ id: premiumWatchlist.contentId, title: premiumContent.title, kind: premiumContent.kind, value: count() }).from(premiumWatchlist).innerJoin(premiumContent, eq(premiumContent.id, premiumWatchlist.contentId)).groupBy(premiumWatchlist.contentId, premiumContent.id).orderBy(desc(count())).limit(200),
  ]);
  const saved = new Map(saves.map((row) => [row.id, Number(row.value)]));
  const started = new Set(plays.map((row) => row.id));
  return {
    people: Number(people?.value ?? 0), recentPeople: Number(recent?.value ?? 0), starts: Number(totals?.starts ?? 0), finished: Number(totals?.finished ?? 0), views: Number(views?.value ?? 0),
    titles: [
      ...plays.map((row) => ({ id: row.id, title: row.title, kind: row.kind, starts: Number(row.starts), finished: Number(row.finished), reach: row.reach === null ? null : Number(row.reach), saves: saved.get(row.id) ?? 0 })),
      ...saves.filter((row) => !started.has(row.id)).slice(0, 20).map((row) => ({ id: row.id, title: row.title, kind: row.kind, starts: 0, finished: 0, reach: null, saves: Number(row.value) })),
    ],
  };
}
