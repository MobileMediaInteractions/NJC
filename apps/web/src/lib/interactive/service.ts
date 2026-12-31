import "server-only";

import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { get } from "@vercel/blob";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { interactiveSaves } from "@harborline/backend/schema";
import { getOptionalAccountId } from "@/lib/auth";
import { getPrivateBlobToken } from "@/lib/blob-storage";
import { checkSave, exclusivityOver } from "@/lib/interactive/pass";
import { owns } from "@/lib/store/library";
import { freeWindow } from "@/lib/store/window";
import { isInteractiveId, type InteractiveId } from "@/lib/interactive/registry";
import { getPremiumContentBySlug, resolveNjcPlusSurface, resolvePremiumAccess } from "@/lib/njc-plus";

const quiet = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
export const refuse = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status, headers: quiet });
export const reply = (data: unknown, status = 200) => NextResponse.json({ data, meta: { apiVersion: "1" } }, { status, headers: quiet });
export const passSecret = () => process.env.CLERK_SECRET_KEY?.trim() || null;

async function openFree(slug: string) {
  const content = await getPremiumContentBySlug(slug), game = content?.presentation?.experienceId;
  if (!content || content.kind !== "interactive" || !isInteractiveId(game) || !["open", "over"].includes(freeWindow(content.presentation).state)) return null;
  const user = await getOptionalAccountId(); if (!user) return null;
  // During the week it opens for anyone who added it. During and after, for anyone whose NJC+ includes it, whether or not games are switched on inside NJC+.
  if (!(freeWindow(content.presentation).state === "open" && (await owns(user, content.id))) && !(await resolvePremiumAccess(content, user)).allowed) return null;
  return { state: "open" as const, content, game, user, studioPreview: false };
}
/** The one place that decides who may open an interactive film. Closed and missing titles look the same from outside. */
export async function openInteractive(slug: string, preview?: string) {
  // A free week in the store is open to people who have never been near NJC+, so it is looked at first.
  if (!preview) { const free = await openFree(slug); if (free) return free; }
  const surface = await resolveNjcPlusSurface({ preview, feature: "njc_plus_interactive" });
  if (!surface.available) return { state: "closed" as const };
  const content = await getPremiumContentBySlug(slug, surface.studioPreview), game = content?.presentation?.experienceId;
  if (!content || content.kind !== "interactive" || !isInteractiveId(game)) return { state: "missing" as const };
  const user = await getOptionalAccountId();
  if (!user) return { state: "sign-in" as const, content };
  const allowed = surface.studioPreview || exclusivityOver(content) || (await resolvePremiumAccess(content, user)).allowed;
  return allowed ? { state: "open" as const, content, game, user, studioPreview: surface.studioPreview } : { state: "locked" as const, content };
}
export async function guardInteractive(request: Request, slug: string) {
  const opened = await openInteractive(slug, new URL(request.url).searchParams.get("preview") ?? undefined);
  if (opened.state === "open") return opened;
  if (opened.state === "sign-in") return refuse("unauthorized", "Sign in to play.", 401);
  if (opened.state === "locked") return refuse("locked", "Your account doesn’t include this title.", 403);
  return refuse("not_found", "Not found", 404);
}

/** On a developer's own computer the files come from a folder. Everywhere else they come from private storage. */
const folder = () => (process.env.NODE_ENV === "production" ? null : process.env.NJC_INTERACTIVE_DIR || null);
export async function currentBuild(game: InteractiveId): Promise<string | null> {
  try {
    const local = folder(), token = getPrivateBlobToken(); let text: string | null = null;
    if (local) text = await readFile(path.join(local, game, "current.json"), "utf8");
    else if (token) { const blob = await get(`interactive/${game}/current.json`, { access: "private", token }); text = blob ? await new Response(blob.stream).text() : null; }
    const build = text ? (JSON.parse(text) as { build?: unknown }).build : null; return typeof build === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(build) ? build : null;
  } catch { return null; }
}
export async function sendFile(game: string, file: { path: string; type: string }, range: string | null) {
  const headers = new Headers({ "Content-Type": file.type, "Cache-Control": "private, max-age=31536000, immutable", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" }), local = folder();
  if (local) {
    const base = path.resolve(local, game), full = path.resolve(base, file.path); if (!full.startsWith(base + path.sep)) return null;
    const size = await stat(full).then((info) => (info.isFile() ? info.size : null), () => null); if (size === null) return null;
    const match = /^bytes=(\d+)-(\d*)$/.exec(range ?? ""), from = match ? Number(match[1]) : 0, to = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (match && from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    headers.set("Content-Length", String(to - from + 1)); if (match) headers.set("Content-Range", `bytes ${from}-${to}/${size}`);
    return new Response(Readable.toWeb(createReadStream(full, { start: from, end: to })) as ReadableStream, { status: match ? 206 : 200, headers });
  }
  const token = getPrivateBlobToken(); if (!token) return null;
  const blob = await get(`interactive/${game}/${file.path}`, { access: "private", token, headers: range ? { Range: range } : undefined }); if (!blob) return null;
  for (const name of ["content-range", "content-length", "etag"]) { const value = blob.headers.get(name); if (value) headers.set(name, value); }
  // The storage library calls every answer 200, so a part of a file is known by its range.
  return new Response(blob.stream, { status: headers.has("content-range") ? 206 : 200, headers });
}

const mine = (user: string, content: string) => and(eq(interactiveSaves.userClerkId, user), eq(interactiveSaves.contentId, content));
export async function readSave(user: string, content: string) {
  if (!hasDatabase()) return null; const [row] = await getDb().select().from(interactiveSaves).where(mine(user, content)).limit(1);
  return row ? { save: row.save, revision: row.revision, settings: row.settings, finished: Boolean(row.finishedAt), seconds: row.seconds, updatedAt: row.updatedAt.toISOString() } : null;
}
/** Keeps a save only if it follows the one already kept. Otherwise nothing changes and the newer one is returned. */
export async function keepSave(user: string, content: string, save: Record<string, unknown>, revision: number) {
  const facts = checkSave(save); if (!facts) return { problem: "invalid" as const };
  await getDb().insert(interactiveSaves).values({ userClerkId: user, contentId: content }).onConflictDoNothing();
  const [row] = await getDb().update(interactiveSaves).set({ save, format: facts.format, seconds: facts.seconds, revision: sql`${interactiveSaves.revision} + 1`, updatedAt: new Date(), ...(facts.finished ? { finishedAt: sql`coalesce(${interactiveSaves.finishedAt}, now())` } : {}) })
    .where(and(mine(user, content), or(isNull(interactiveSaves.save), eq(interactiveSaves.revision, revision)))).returning({ revision: interactiveSaves.revision });
  return row ? { revision: row.revision } : { conflict: await readSave(user, content) };
}
export async function keepSettings(user: string, content: string, settings: Record<string, unknown>) {
  await getDb().insert(interactiveSaves).values({ userClerkId: user, contentId: content, settings }).onConflictDoUpdate({ target: [interactiveSaves.userClerkId, interactiveSaves.contentId], set: { settings, updatedAt: new Date() } });
}
/** Starting over clears the place, not the settings or the fact that it was finished once. */
export async function clearSave(user: string, content: string) { await getDb().update(interactiveSaves).set({ save: null, format: null, seconds: 0, revision: sql`${interactiveSaves.revision} + 1`, updatedAt: new Date() }).where(mine(user, content)); }
