import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { isGameId, type GameId } from "@/games/registry";
import { getOptionalAccountId } from "@/lib/auth";
import { findEdition, type EditionRow } from "@/lib/games/editions";
import { hashSecret, newPlayerKey, PLAYER_COOKIE, PlayError, type Player } from "@/lib/games/plays";
import { getGameSettings } from "@/lib/games/settings";

export const failure = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
/** Another site cannot make somebody play, save or share. */
export const sameSite = (request: Request) => { const origin = request.headers.get("origin"); if (!origin) return true; try { return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; } };
/** Who is playing: an account, or a random key this browser keeps in a cookie scripts cannot read. */
export async function readPlayer(create: boolean): Promise<Player> {
  const jar = await cookies(), userClerkId = await getOptionalAccountId(); let key = jar.get(PLAYER_COOKIE)?.value;
  if (!key || !/^[\w-]{32}$/.test(key)) { key = undefined; if (create && !userClerkId) { key = newPlayerKey(); jar.set(PLAYER_COOKIE, key, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 400 * 86_400 }); } }
  return { userClerkId, keyHash: key ? hashSecret(key) : null };
}
export async function loadEdition(params: Promise<{ game: string; edition: string }>): Promise<{ game: GameId; edition: EditionRow } | NextResponse> {
  const { game, edition: key } = await params;
  if (!hasDatabase()) return failure("unavailable", "Games aren’t available right now.", 503);
  if (!isGameId(game)) return failure("not_found", "There’s no game at this address.", 404);
  const { settings } = await getGameSettings();
  if (!settings.open || !settings.games[game].visible) return failure("closed", "This game is closed for now.", 404);
  const found = await findEdition(game, key);
  return found ? { game, edition: found.row } : failure("not_found", "There’s no puzzle at this address.", 404);
}
export function playFailure(error: unknown) {
  if (error instanceof PlayError) return failure(error.code, error.message, error.status);
  console.error("A games request failed", error);
  return failure("failed", "That didn’t save. Your place is still kept on this device.", 500);
}
