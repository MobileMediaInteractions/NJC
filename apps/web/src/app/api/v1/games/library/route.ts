import { hasDatabase } from "@harborline/backend/db";
import { NextResponse } from "next/server";
import { getOptionalAccountId } from "@/lib/auth";
import { failure, sameSite } from "@/lib/games/request";
import { addGame, removeGame } from "@/lib/store/library";
import { findListing, standingOf } from "@/lib/store/service";

export const runtime = "nodejs";
async function start(request: Request) {
  if (!sameSite(request)) return failure("forbidden", "Open this from the site.", 403);
  if (!hasDatabase()) return failure("unavailable", "The store isn’t available right now.", 503);
  const user = await getOptionalAccountId(); if (!user) return failure("unauthorized", "Sign in to add games to your account.", 401);
  const text = await request.text(); let slug: unknown = null; if (text.length < 1000) try { slug = (JSON.parse(text) as { slug?: unknown } | null)?.slug; } catch { /* answered below */ }
  const one = typeof slug === "string" && /^[a-z0-9-]{1,160}$/.test(slug) ? await findListing(slug) : null;
  return one ? { user, one } : failure("not_found", "That game isn’t in the store.", 404);
}
const done = (data: unknown) => NextResponse.json({ data, meta: { apiVersion: "1" } }, { headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  const asked = await start(request); if (asked instanceof NextResponse) return asked;
  const now = await standingOf(asked.one, asked.user); if (now.can === "play") return done({ added: true });
  if (now.can !== "add") return failure("closed", now.can === "wait" ? "This game’s free week hasn’t started yet." : "The free week has ended. This game is now part of NJC+.", 403);
  await addGame(asked.user, asked.one.content.id, now.member ? "member" : "free"); return done({ added: true });
}
export async function DELETE(request: Request) { const asked = await start(request); if (asked instanceof NextResponse) return asked; await removeGame(asked.user, asked.one.content.id); return done({ added: false }); }
