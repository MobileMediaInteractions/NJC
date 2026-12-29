import "server-only";

import { and, asc, count, desc, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { premiumAuditLogs, premiumBetaKeyBatches, premiumBetaKeys, premiumCommentReports, premiumComments, premiumContent } from "@harborline/backend/schema";
import { getInvitedBetaTesterLimit } from "@/lib/njc-plus-beta";
import { countBetaPlaces } from "@/lib/njc-plus-beta-service";
import { loadStaffNames } from "@/lib/staff-names";

const listed = { id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, status: premiumContent.status, scheduledAt: premiumContent.scheduledAt, availableFrom: premiumContent.availableFrom, availableUntil: premiumContent.availableUntil, updatedAt: premiumContent.updatedAt };

/** Everything the NJC+ desk needs on one screen, read from the library as it stands. */
export async function loadPlusDesk({ admin, publisher }: { admin: boolean; publisher: boolean }, now = new Date()) {
  const db = getDb();
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const [counts, review, upcoming, leaving, unpictured, recent, comments, reports, beta, activity] = await Promise.all([
    db.select({ status: premiumContent.status, value: count() }).from(premiumContent).groupBy(premiumContent.status),
    db.select(listed).from(premiumContent).where(eq(premiumContent.status, "review")).orderBy(asc(premiumContent.updatedAt)).limit(8),
    db.select(listed).from(premiumContent).where(or(eq(premiumContent.status, "scheduled"), and(eq(premiumContent.status, "published"), gt(premiumContent.availableFrom, now)))).limit(20),
    db.select(listed).from(premiumContent).where(and(eq(premiumContent.status, "published"), gt(premiumContent.availableUntil, now), lte(premiumContent.availableUntil, soon))).orderBy(asc(premiumContent.availableUntil)).limit(6),
    db.select(listed).from(premiumContent).where(and(eq(premiumContent.status, "published"), isNull(premiumContent.imageUrl))).orderBy(desc(premiumContent.publishedAt)).limit(6),
    db.select(listed).from(premiumContent).where(ne(premiumContent.status, "archived")).orderBy(desc(premiumContent.updatedAt)).limit(8),
    publisher ? db.select({ value: count() }).from(premiumComments).where(eq(premiumComments.status, "pending")) : [],
    publisher ? db.select({ value: count() }).from(premiumCommentReports).where(eq(premiumCommentReports.status, "open")) : [],
    admin ? Promise.all([
      countBetaPlaces(db, now),
      db.select({ value: count() }).from(premiumBetaKeys).innerJoin(premiumBetaKeyBatches, eq(premiumBetaKeyBatches.id, premiumBetaKeys.batchId))
        .where(and(isNull(premiumBetaKeys.redeemedAt), isNull(premiumBetaKeys.revokedAt), gt(premiumBetaKeyBatches.redeemBy, now))),
    ]) : null,
    publisher ? db.select({ id: premiumAuditLogs.id, action: premiumAuditLogs.action, actor: premiumAuditLogs.actorClerkId, at: premiumAuditLogs.createdAt, title: premiumContent.title, contentId: premiumContent.id }).from(premiumAuditLogs)
      .innerJoin(premiumContent, eq(premiumAuditLogs.targetId, sql`${premiumContent.id}::text`)).where(eq(premiumAuditLogs.targetType, "content")).orderBy(desc(premiumAuditLogs.createdAt)).limit(6) : [],
  ]);
  const names = await loadStaffNames(activity.map((entry) => entry.actor));
  return {
    counts: Object.fromEntries(counts.map((row) => [row.status, Number(row.value)])) as Record<string, number>,
    review, leaving, unpictured, recent,
    upcoming: upcoming.map((item) => ({ ...item, at: item.status === "scheduled" ? later(item.scheduledAt, item.availableFrom) : item.availableFrom })).sort((left, right) => (left.at?.getTime() ?? 0) - (right.at?.getTime() ?? 0)).slice(0, 8),
    pendingComments: Number(comments[0]?.value ?? 0), openReports: Number(reports[0]?.value ?? 0),
    beta: beta ? { used: beta[0], limit: getInvitedBetaTesterLimit(), unusedKeys: Number(beta[1][0]?.value ?? 0) } : null,
    activity: activity.map((entry) => ({ ...entry, actor: names.get(entry.actor) ?? "Former colleague" })),
  };
}

function later(left: Date | null, right: Date | null) { return left && right ? (left > right ? left : right) : left ?? right; }
