import { and, eq } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { apiAuditLogs, storyPackageItems, storyPackages } from "@harborline/backend/schema";
import type { StoryPackageInput } from "@/lib/story-package-input";

export class StalePackageError extends Error {}
export class MissingPackageError extends Error {}

/** Saves the package and its pieces together, or not at all. */
export async function saveStoryPackage(input: StoryPackageInput, actor: string, existing?: { id: string; expectedRevision: number }) {
  return getDb().transaction(async (tx) => {
    const now = new Date();
    const values = { title: input.title, slug: input.slug, summary: input.summary, status: input.status, updatedByClerkId: actor, updatedAt: now };
    let saved: typeof storyPackages.$inferSelect | undefined;
    if (existing) {
      const [current] = await tx.select().from(storyPackages).where(eq(storyPackages.id, existing.id)).limit(1);
      if (!current) throw new MissingPackageError();
      [saved] = await tx.update(storyPackages)
        .set({ ...values, revision: existing.expectedRevision + 1, publishedAt: input.status === "published" ? current.publishedAt ?? now : current.publishedAt })
        .where(and(eq(storyPackages.id, existing.id), eq(storyPackages.revision, existing.expectedRevision))).returning();
      if (!saved) throw new StalePackageError();
      await tx.delete(storyPackageItems).where(eq(storyPackageItems.packageId, saved.id));
    } else {
      [saved] = await tx.insert(storyPackages).values({ ...values, createdByClerkId: actor, publishedAt: input.status === "published" ? now : null }).returning();
    }
    if (input.items.length) {
      await tx.insert(storyPackageItems).values(input.items.map((item, position) => ({
        packageId: saved!.id, position, storyId: item.kind === "story" ? item.id : null, liveEventId: item.kind === "live" ? item.id : null, note: item.note || null,
      })));
    }
    await tx.insert(apiAuditLogs).values({ actorClerkId: actor, event: existing ? "story_package.updated" : "story_package.created", metadata: { packageId: saved!.id, slug: input.slug, status: input.status, items: input.items.length } });
    return saved!;
  });
}

export function isUniqueViolation(error: unknown): boolean {
  const value = error as { code?: string; cause?: unknown } | null;
  return Boolean(value && (value.code === "23505" || (value.cause && isUniqueViolation(value.cause))));
}
