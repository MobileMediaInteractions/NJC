import { list, put } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent, premiumContentRevisions } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { getPrivateBlobToken } from "@/lib/blob-storage";
import { sameSite } from "@/lib/games/request";
import { isInteractiveId } from "@/lib/interactive/registry";
import { isBuild, MAX_GAME_FILE, MAX_GAME_FILES, readGameFile } from "@/lib/interactive/release";
import { writePremiumAudit } from "@/lib/njc-plus";
import { absoluteUrl } from "@/lib/seo";
import { storeGames } from "@/lib/store/catalog";
import { freeWeek } from "@/lib/store/window";

export const runtime = "nodejs";
export const maxDuration = 60;
const refuse = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status });
async function start(request: Request) {
  const viewer = await getStudioUser(), token = getPrivateBlobToken();
  if (!viewer || viewer.role !== "admin") return refuse("forbidden", "Only an administrator can release a game.", 403);
  if (request.method !== "GET" && !sameSite(request)) return refuse("forbidden", "Open this from Studio.", 403);
  if (!token || !hasDatabase()) return refuse("service_not_configured", "Private storage and the database are needed to release a game.", 503);
  return { viewer, token };
}
async function stored(game: string, build: string, token: string) {
  const found = new Map<string, number>(); let cursor: string | undefined;
  do { const page = await list({ prefix: `interactive/${game}/${build}/`, limit: 1000, cursor, token }); for (const blob of page.blobs) found.set(blob.pathname, blob.size); cursor = page.hasMore ? page.cursor : undefined; } while (cursor && found.size <= MAX_GAME_FILES);
  return found;
}
/** What has already arrived, so an interrupted upload carries on instead of starting again. */
export async function GET(request: Request) {
  const ready = await start(request); if (ready instanceof NextResponse) return ready;
  const query = new URL(request.url).searchParams, game = query.get("game"), build = query.get("build"); if (!isInteractiveId(game) || !isBuild(build)) return refuse("invalid_request", "That isn’t a game build.", 400);
  return NextResponse.json({ data: Object.fromEntries(await stored(game, build, ready.token)) }, { headers: { "Cache-Control": "no-store" } });
}
/** Lets the browser put one file straight into private storage. */
export async function POST(request: Request) {
  const ready = await start(request); if (ready instanceof NextResponse) return ready;
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null; if (!body) return refuse("invalid_request", "Upload request is invalid.", 400);
  try {
    return NextResponse.json(await handleUpload({ body, request, token: ready.token, onBeforeGenerateToken: async (pathname) => {
      const file = readGameFile(pathname); if (!file) throw new Error("That file can’t be part of a game.");
      return { allowedContentTypes: [file.type], maximumSizeInBytes: MAX_GAME_FILE, addRandomSuffix: false, allowOverwrite: false };
    } }));
  } catch (error) { console.error("Game file refused", error); return refuse("upload_failed", "The file could not be uploaded.", 400); }
}
/** Checks that everything arrived, makes this build the live one and opens the free week. */
export async function PUT(request: Request) {
  const ready = await start(request); if (ready instanceof NextResponse) return ready; const { viewer, token } = ready;
  const body = (await request.json().catch(() => null)) as { game?: unknown; build?: unknown; files?: unknown } | null, game = body?.game, build = body?.build, files = body?.files;
  if (!isInteractiveId(game) || !isBuild(build) || !files || typeof files !== "object" || Array.isArray(files)) return refuse("invalid_request", "That isn’t a game build.", 400);
  const wanted = Object.entries(files as Record<string, unknown>); if (!wanted.length || wanted.length > MAX_GAME_FILES || !(`interactive/${game}/${build}/game.js` in files)) return refuse("invalid_request", "The game file is missing from that folder.", 400);
  const have = await stored(game, build, token), missing = wanted.filter(([path, size]) => have.get(path) !== size).length; if (missing) return refuse("incomplete", `${missing} ${missing === 1 ? "file hasn’t" : "files haven’t"} arrived. Press the button again to send the rest.`, 409);
  const about = storeGames[game], slug = "the-last-call-prologue", now = new Date(), [old] = await getDb().select().from(premiumContent).where(eq(premiumContent.slug, slug)).limit(1);
  if (old && old.kind !== "interactive") return refuse("taken", "Another title already uses this game’s address.", 409);
  await put(`interactive/${game}/current.json`, JSON.stringify({ build }), { access: "private", token, contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  /* releasing a newer build during or after the week never restarts the week */
  const dates = old?.status === "published" && old.presentation.freeUntil ? { freeFrom: old.presentation.freeFrom, freeUntil: old.presentation.freeUntil } : freeWeek(now.getTime());
  const content = await getDb().transaction(async (tx) => {
    const presentation = { ...old?.presentation, experienceId: game, contentNotes: old?.presentation.contentNotes ?? about.before[0], ...dates };
    const [row] = old
      ? await tx.update(premiumContent).set({ status: "published", publishedAt: old.publishedAt ?? now, presentation, updatedByClerkId: viewer.id, updatedAt: now }).where(eq(premiumContent.id, old.id)).returning()
      : await tx.insert(premiumContent).values({ kind: "interactive", status: "published", slug, title: `${about.name}, Prologue`, summary: about.line, imageUrl: absoluteUrl(about.art.wide), imageAlt: about.art.alt, isOriginal: true, paywallPolicy: "njc_plus", publishedAt: now, presentation, createdByClerkId: viewer.id, updatedByClerkId: viewer.id }).returning();
    if (!row) throw new Error("The title was not saved");
    const versions = await tx.select({ version: premiumContentRevisions.version }).from(premiumContentRevisions).where(eq(premiumContentRevisions.contentId, row.id));
    await tx.insert(premiumContentRevisions).values({ contentId: row.id, version: Math.max(0, ...versions.map((one) => one.version)) + 1, snapshot: row, note: `Released build ${build}`, editorClerkId: viewer.id });
    await writePremiumAudit({ request, actorClerkId: viewer.id, action: "content.published", targetType: "premium_content", targetId: row.id, metadata: { build, ...dates }, tx }); return row;
  });
  revalidatePath("/games"); revalidatePath("/games/store");
  return NextResponse.json({ data: { slug: content.slug, ...dates } });
}
