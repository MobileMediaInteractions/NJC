import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { claimPlays } from "@/lib/games/plays";
import { failure, playFailure, readPlayer, sameSite } from "@/lib/games/request";

export const dynamic = "force-dynamic";

/** Runs after sign-in and brings this browser's finished puzzles into the account. */
export async function POST(request: Request) {
  if (!sameSite(request)) return failure("forbidden", "Sign in from the Courier’s own site.", 403);
  if (!hasDatabase()) return failure("unavailable", "Games aren’t available right now.", 503);
  const player = await readPlayer(false);
  if (!player.userClerkId) return failure("unauthorized", "Sign in to keep your results.", 401);
  try { return NextResponse.json({ data: player.keyHash ? await claimPlays(player.userClerkId, player.keyHash) : { claimed: 0, earned: [] } }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return playFailure(error); }
}
