import { NextResponse } from "next/server";
import { act, findPlay, playInput } from "@/lib/games/plays";
import { wornInkSet } from "@/lib/games/wallet";
import { failure, loadEdition, playFailure, readPlayer, sameSite } from "@/lib/games/request";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ game: string; edition: string }> };

/** Where this player left off, if anywhere. Looking never starts a play. */
export async function GET(_request: Request, { params }: Context) {
  try {
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    const player = await readPlayer(false), play = await findPlay(found.edition.id, player);
    const data = play ? await act(found.game, found.edition, player, { action: "start" }) : null;
    return NextResponse.json({ data, meta: { signedIn: Boolean(player.userClerkId), inkSet: found.game === "overprint" && player.userClerkId ? await wornInkSet(player.userClerkId) : undefined } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return playFailure(error); }
}
export async function POST(request: Request, { params }: Context) {
  if (!sameSite(request)) return failure("forbidden", "Play from the Courier’s own site.", 403);
  const input = playInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("invalid_request", "That move wasn’t understood.", 400);
  try {
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    return NextResponse.json({ data: await act(found.game, found.edition, await readPlayer(true), input.data) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return playFailure(error); }
}
