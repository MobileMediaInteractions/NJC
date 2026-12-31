import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent } from "@harborline/backend/schema";
import { getOptionalAccountId } from "@/lib/auth";
import { isInteractiveId } from "@/lib/interactive/registry";
import { getPremiumContentBySlug, resolvePremiumAccess, visiblePremiumContent } from "@/lib/njc-plus";
import { storeGames } from "@/lib/store/catalog";
import { owns } from "@/lib/store/library";
import { freeWindow, standing } from "@/lib/store/window";

type Content = NonNullable<Awaited<ReturnType<typeof getPremiumContentBySlug>>>;
/** A game is in the store once it is published and somebody has given it free dates. Without them it stays inside NJC+. */
export function listing(content: Content, now = Date.now()) {
  const id = content.presentation?.experienceId; if (content.kind !== "interactive" || !isInteractiveId(id)) return null;
  const window = freeWindow(content.presentation, now); return window.state === "none" ? null : { content, id, about: storeGames[id], window };
}
export type Listing = NonNullable<ReturnType<typeof listing>>;
export async function listings() {
  if (!hasDatabase()) return [];
  const rows = await getDb().select().from(premiumContent).where(and(eq(premiumContent.kind, "interactive"), visiblePremiumContent())).orderBy(desc(premiumContent.publishedAt)).limit(50);
  return rows.map((row) => listing(row)).filter((one) => one !== null);
}
export async function findListing(slug: string) { const content = await getPremiumContentBySlug(slug); return content ? listing(content) : null; }
export async function standingOf(one: Listing, user?: string | null) {
  const account = user === undefined ? await getOptionalAccountId() : user; if (!account) return { user: null, member: false, owned: false, can: standing({ signedIn: false, member: false, owned: false }, one.window) };
  const [owned, access] = await Promise.all([owns(account, one.content.id), resolvePremiumAccess(one.content, account)]), member = access.allowed;
  return { user: account, member, owned, can: standing({ signedIn: true, member, owned }, one.window) };
}
