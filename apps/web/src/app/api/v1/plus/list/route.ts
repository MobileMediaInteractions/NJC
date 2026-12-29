import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent, premiumWatchlist } from "@harborline/backend/schema";
import { getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface, visiblePremiumContent } from "@/lib/njc-plus";

const headers = { "Cache-Control": "no-store, private" };
const failure = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status, headers });
const input = z.object({ contentId: z.uuid(), saved: z.boolean() });

async function viewer() {
  if (!(await resolveNjcPlusSurface()).available) return { denied: failure(404, "not_found", "Not found") } as const;
  const userId = await getOptionalAccountId();
  if (!userId) return { denied: failure(401, "unauthorized", "Sign in to keep a list") } as const;
  if (!hasDatabase()) return { denied: failure(503, "service_not_configured", "My List is unavailable right now") } as const;
  return { userId } as const;
}

export async function GET() {
  const { userId, denied } = await viewer();
  if (denied) return denied;
  const rows = await getDb().select({ contentId: premiumWatchlist.contentId, savedAt: premiumWatchlist.createdAt }).from(premiumWatchlist)
    .where(eq(premiumWatchlist.userClerkId, userId)).orderBy(desc(premiumWatchlist.createdAt)).limit(500);
  return NextResponse.json({ data: rows, meta: { apiVersion: "1" } }, { headers });
}

export async function PUT(request: Request) {
  const { userId, denied } = await viewer();
  if (denied) return denied;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(400, "invalid_request", "That title could not be saved");
  const { contentId, saved } = parsed.data;
  if (!saved) {
    await getDb().delete(premiumWatchlist).where(and(eq(premiumWatchlist.userClerkId, userId), eq(premiumWatchlist.contentId, contentId)));
    return NextResponse.json({ data: { contentId, saved: false } }, { headers });
  }
  // Announced titles can be saved before they arrive; nothing else unpublished can.
  const [content] = await getDb().select({ id: premiumContent.id }).from(premiumContent).where(and(eq(premiumContent.id, contentId), visiblePremiumContent())).limit(1);
  const [announced] = content ? [content] : await getDb().select({ id: premiumContent.id }).from(premiumContent).where(and(eq(premiumContent.id, contentId), eq(premiumContent.announced, true))).limit(1);
  if (!announced) return failure(404, "not_found", "That title is no longer on NJC+");
  await getDb().insert(premiumWatchlist).values({ userClerkId: userId, contentId }).onConflictDoNothing();
  return NextResponse.json({ data: { contentId, saved: true } }, { headers });
}
