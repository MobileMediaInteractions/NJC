import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { gameLibrary, interactiveSaves, premiumContent } from "@harborline/backend/schema";

const mine = (user: string, content: string) => and(eq(gameLibrary.userClerkId, user), eq(gameLibrary.contentId, content));
export async function owns(user: string, content: string) { if (!hasDatabase()) return false; const [row] = await getDb().select({ id: gameLibrary.id }).from(gameLibrary).where(mine(user, content)).limit(1); return Boolean(row); }
/** Adding twice changes nothing. */
export async function addGame(user: string, content: string, via: "free" | "member") { await getDb().insert(gameLibrary).values({ userClerkId: user, contentId: content, via }).onConflictDoNothing(); }
/** Takes the game off the shelf. The place in the story is kept, so adding it again carries on. */
export async function removeGame(user: string, content: string) { await getDb().delete(gameLibrary).where(mine(user, content)); }
export async function shelf(user: string) {
  if (!hasDatabase()) return [];
  return getDb().select({ content: premiumContent, addedAt: gameLibrary.addedAt, seconds: interactiveSaves.seconds, finishedAt: interactiveSaves.finishedAt }).from(gameLibrary).innerJoin(premiumContent, eq(premiumContent.id, gameLibrary.contentId))
    .leftJoin(interactiveSaves, and(eq(interactiveSaves.contentId, gameLibrary.contentId), eq(interactiveSaves.userClerkId, gameLibrary.userClerkId))).where(eq(gameLibrary.userClerkId, user)).orderBy(desc(gameLibrary.addedAt)).limit(100);
}
