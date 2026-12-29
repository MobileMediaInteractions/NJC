import { desc, inArray } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumAuditLogs, premiumContent } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { auditLabel } from "@/lib/njc-plus-audit-labels";
import { siteConfig } from "@/lib/site";
import { loadStaffNames } from "@/lib/staff-names";

export const metadata = { title: "NJC+ history" };

const pageSize = 60;

export default async function NjcPlusHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (!["admin", "editor"].includes(viewer.role)) return <div className="desk-head"><div><h1>History</h1><p>Only administrators and editors can read the full NJC+ history. Each title’s own history is on its page.</p></div></div>;
  const page = Math.max(1, Math.min(500, Number((await searchParams).page) || 1));
  const found = hasDatabase() ? await getDb().select().from(premiumAuditLogs).orderBy(desc(premiumAuditLogs.createdAt)).limit(pageSize + 1).offset((page - 1) * pageSize) : [];
  const logs = found.slice(0, pageSize);
  const ids = [...new Set(logs.filter((log) => log.targetType === "content").map((log) => log.targetId).filter((id) => /^[0-9a-f-]{36}$/.test(id)))];
  const [names, titles] = await Promise.all([
    loadStaffNames(logs.map((log) => log.actorClerkId)),
    ids.length ? getDb().select({ id: premiumContent.id, title: premiumContent.title }).from(premiumContent).where(inArray(premiumContent.id, ids)) : [],
  ]);
  const title = new Map(titles.map((item) => [item.id, item.title]));
  const time = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: siteConfig.timezone });
  return (
    <>
      <div className="desk-head"><div><h1>History</h1><p>Who changed what on NJC+, newest first. Entries cannot be edited or removed.</p></div></div>
      {logs.length ? (
        <div className="queue"><div className="queue__table"><table>
          <thead><tr><th scope="col">Change</th><th scope="col">By</th><th scope="col">When</th></tr></thead>
          <tbody>{logs.map((log) => (
            <tr key={log.id}>
              <td>{title.has(log.targetId) ? <><Link href={`/studio/njc-plus/content/${log.targetId}`}>{title.get(log.targetId)}</Link><small>{auditLabel(log.action)}</small></> : <strong>{auditLabel(log.action)}</strong>}{log.reason ? <small>{log.reason}</small> : null}</td>
              <td title={log.actorClerkId}>{names.get(log.actorClerkId) ?? "An NJC+ account"}</td>
              <td><time dateTime={log.createdAt.toISOString()}>{time.format(log.createdAt)}</time></td>
            </tr>
          ))}</tbody>
        </table></div></div>
      ) : <p className="desk-none">Nothing has been changed yet.</p>}
      {page > 1 || found.length > pageSize ? <div className="desk-actions">{page > 1 ? <Link href={`?page=${page - 1}`}>Newer</Link> : null}{found.length > pageSize ? <Link href={`?page=${page + 1}`}>Older</Link> : null}</div> : null}
    </>
  );
}
