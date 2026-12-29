import { NextResponse } from "next/server";
import { editionLabel } from "@/games/share-text";
import type { GameScore } from "@/games/score";
import { gameCard, isCardFormat } from "@/lib/games/cards";
import { findPlay } from "@/lib/games/plays";
import { failure, loadEdition, playFailure, readPlayer } from "@/lib/games/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The player's own result as a picture. Only their browser can ask for it, and nothing is stored. */
export async function GET(request: Request, { params }: { params: Promise<{ game: string; edition: string }> }) {
  try {
    const format = new URL(request.url).searchParams.get("format") ?? "square";
    if (!isCardFormat(format)) return failure("invalid_request", "Choose a picture shape.", 400);
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    const play = await findPlay(found.edition.id, await readPlayer(false));
    if (!play?.score) return failure("not_finished", "Finish the puzzle first.", 404);
    return await gameCard({ game: found.game, label: editionLabel({ game: found.game, number: found.edition.number, title: found.edition.title }), format, score: play.score as GameScore, cache: "private, no-store" });
  } catch (error) { return playFailure(error); }
}
