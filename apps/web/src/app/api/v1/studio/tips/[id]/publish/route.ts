import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { newsTips, publishedTips } from "@harborline/backend/schema";
import { writeApiAudit } from "@/lib/api-keys";
import { getStudioUser } from "@/lib/auth";
import { failure, sameSite } from "@/lib/games/request";
import { canPublishTips } from "@/lib/newsroom-tips";
import { tipSlug } from "@/lib/published-tips";
import { publishTipInput } from "@/lib/tip-text";

type Context = { params: Promise<{ id: string }> };
async function open(request: Request, { params }: Context) {
  if (!sameSite(request)) return failure("forbidden", "Use Studio on the Courier’s own site.", 403);
  const viewer = await getStudioUser(); if (!viewer) return failure("unauthorized", "Sign in to Studio first.", 401);
  if (!canPublishTips(viewer.role)) return failure("forbidden", "A producer, editor or administrator has to publish tips.", 403);
  if (!hasDatabase()) return failure("unavailable", "The database isn’t connected.", 503);
  const id = z.uuid().safeParse((await params).id); return id.success ? { viewer, id: id.data } : failure("not_found", "That tip doesn’t exist.", 404);
}
const refresh = (slug: string) => { revalidatePath("/tips"); revalidatePath(`/tips/${slug}`); revalidatePath("/studio/tips"); };

/** Publishes a closed tip, or updates one that is already public. The address stays the same. */
export async function POST(request: Request, context: Context) {
  const ready = await open(request, context); if (ready instanceof NextResponse) return ready; const { viewer, id } = ready;
  const parsed = publishTipInput.safeParse(await request.json().catch(() => null)); if (!parsed.success) return failure("invalid_request", parsed.error.issues[0]?.message ?? "Check the form.", 400);
  try {
    const [tip] = await getDb().select({ id: newsTips.id, status: newsTips.status, category: newsTips.category }).from(newsTips).where(eq(newsTips.id, id)).limit(1);
    if (!tip) return failure("not_found", "That tip doesn’t exist.", 404); if (tip.status !== "closed") return failure("not_closed", "Mark the tip Closed before publishing it.", 409);
    const now = new Date(), values = { ...parsed.data, category: tip.category, status: "published" as const, publishedByClerkId: viewer.id, updatedAt: now };
    const [saved] = await getDb().insert(publishedTips).values({ tipId: id, slug: tipSlug(parsed.data.headline, id), ...values }).onConflictDoUpdate({ target: publishedTips.tipId, set: values }).returning({ slug: publishedTips.slug });
    await writeApiAudit({ actorClerkId: viewer.id, event: "news_tip.published", request, metadata: { tipId: id, slug: saved.slug } }); refresh(saved.slug);
    return NextResponse.json({ data: { path: `/tips/${saved.slug}` } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error("A news tip could not be published", { tipId: id, error }); return failure("failed", "The tip wasn’t published. Try again.", 500); }
}
export async function DELETE(request: Request, context: Context) {
  const ready = await open(request, context); if (ready instanceof NextResponse) return ready; const { viewer, id } = ready;
  try {
    const [saved] = await getDb().update(publishedTips).set({ status: "removed", updatedAt: new Date() }).where(and(eq(publishedTips.tipId, id), eq(publishedTips.status, "published"))).returning({ slug: publishedTips.slug });
    if (!saved) return failure("not_found", "This tip isn’t public.", 404);
    await writeApiAudit({ actorClerkId: viewer.id, event: "news_tip.unpublished", request, metadata: { tipId: id, slug: saved.slug } }); refresh(saved.slug); return NextResponse.json({ data: {} }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error("A news tip could not be taken down", { tipId: id, error }); return failure("failed", "The tip is still public. Try again.", 500); }
}
