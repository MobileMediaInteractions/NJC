import "server-only";

import { and, desc, eq, lte } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { mediaAssets, premiumContent, premiumContentRevisions } from "@harborline/backend/schema";
import { writePremiumAudit } from "@/lib/njc-plus";
import { premiumPublishProblems } from "@/lib/njc-plus-contract";
import { canPublishStory } from "@/lib/story-workflow";
import type { StaffRole } from "@/lib/types";

const publishingStatuses = ["approved", "scheduled", "published"];
/** Leaving any of these states takes work away from viewers or undoes a publishing decision. */
const protectedStatuses = [...publishingStatuses, "unpublished", "archived"];

export function canMovePremiumContent(role: StaffRole, from: string | null, to: string) {
  if (canPublishStory(role)) return true;
  return !protectedStatuses.includes(to) && !(from && protectedStatuses.includes(from));
}

export async function hasPrivateMedia(mediaAssetId?: string | null) {
  if (!mediaAssetId) return false;
  const [asset] = await getDb().select({ visibility: mediaAssets.visibility }).from(mediaAssets).where(eq(mediaAssets.id, mediaAssetId)).limit(1);
  return Boolean(asset && asset.visibility !== "public");
}

/**
 * Publishes titles whose time has come, holding each one to the same checks as
 * publishing by hand. A title that fails returns to review with the reason.
 */
export async function publishDuePremiumContent(now = new Date()) {
  const due = await getDb().select().from(premiumContent).where(and(eq(premiumContent.status, "scheduled"), lte(premiumContent.scheduledAt, now))).limit(100);
  const published: Array<{ id: string; slug: string }> = [];
  const held: Array<{ id: string; slug: string; reasons: string[] }> = [];
  for (const item of due) {
    const reasons = premiumPublishProblems(item).map((problem) => problem.message);
    if (await hasPrivateMedia(item.mediaAssetId)) reasons.push("The media file is still private");
    const status = reasons.length ? "review" : "published";
    const saved = await getDb().transaction(async (tx) => {
      // Skips a title someone rescheduled or edited after it was read above.
      const [record] = await tx.update(premiumContent)
        .set({ status, publishedAt: reasons.length ? item.publishedAt : item.publishedAt ?? now, revision: item.revision + 1, updatedAt: now })
        .where(and(eq(premiumContent.id, item.id), eq(premiumContent.status, "scheduled"), eq(premiumContent.revision, item.revision)))
        .returning();
      if (!record) return null;
      const note = reasons.length ? `Held at its scheduled time: ${reasons.join("; ")}` : "Published on schedule";
      await insertPremiumRevision(tx, record, note, "system:schedule");
      await writePremiumAudit({ tx, actorClerkId: "system:schedule", action: reasons.length ? "content.schedule_held" : "content.published", targetType: "content", targetId: record.id, reason: note });
      return record;
    });
    if (!saved) continue;
    if (reasons.length) held.push({ id: item.id, slug: item.slug, reasons });
    else published.push({ id: item.id, slug: item.slug });
  }
  return { published, held };
}

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export async function insertPremiumRevision(tx: Transaction, record: typeof premiumContent.$inferSelect, note: string, editorClerkId: string) {
  const [latest] = await tx.select({ version: premiumContentRevisions.version }).from(premiumContentRevisions)
    .where(eq(premiumContentRevisions.contentId, record.id)).orderBy(desc(premiumContentRevisions.version)).limit(1);
  await tx.insert(premiumContentRevisions).values({ contentId: record.id, version: (latest?.version ?? 0) + 1, snapshot: record, note, editorClerkId });
}
