import { desc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumCommentReports, premiumComments, premiumContent } from "@harborline/backend/schema";
import { NjcPlusModeration } from "@/components/studio/njc-plus-moderation";
import { getStudioUser } from "@/lib/auth";
import { loadPeople } from "@/lib/njc-plus-beta-admin";
import { siteConfig } from "@/lib/site";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "NJC+ comments" };

export default async function NjcPlusCommentsPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (!canPublishStory(viewer.role)) return <div className="desk-head"><div><h1>Comments</h1><p>Only editors, producers and administrators can moderate comments.</p></div></div>;
  const [rows, reports] = hasDatabase() ? await Promise.all([
    getDb().select({ id: premiumComments.id, title: premiumContent.title, author: premiumComments.authorClerkId, body: premiumComments.body, status: premiumComments.status, at: premiumComments.createdAt })
      .from(premiumComments).leftJoin(premiumContent, eq(premiumComments.contentId, premiumContent.id)).orderBy(desc(premiumComments.createdAt)).limit(300),
    getDb().select().from(premiumCommentReports).where(eq(premiumCommentReports.status, "open")).orderBy(desc(premiumCommentReports.createdAt)).limit(300),
  ]) : [[], []];
  const people = await loadPeople(rows.map((row) => row.author));
  const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone });
  return (
    <>
      <div className="desk-head"><div><h1>Comments</h1><p>Comments appear on NJC+ only after someone here approves them.</p></div></div>
      <NjcPlusModeration comments={rows.map((row) => ({
        id: row.id, title: row.title ?? "a title no longer in the library", author: people.get(row.author)?.name ?? "Unknown account", body: row.body, status: row.status, at: time.format(row.at),
        reports: reports.filter((report) => report.commentId === row.id).map((report) => ({ id: report.id, reason: report.reason, at: time.format(report.createdAt) })),
      }))} />
    </>
  );
}
