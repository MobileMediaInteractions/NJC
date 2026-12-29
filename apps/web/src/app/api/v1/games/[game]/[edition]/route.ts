import { NextResponse } from "next/server";
import { act, playInput } from "@/lib/games/plays";
import { failure, loadEdition, playFailure, readPlayer, sameSite } from "@/lib/games/request";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ game: string; edition: string }> }) {
  if (!sameSite(request)) return failure("forbidden", "Play from the Courier’s own site.", 403);
  const input = playInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("invalid_request", "That move wasn’t understood.", 400);
  try {
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    return NextResponse.json({ data: await act(found.game, found.edition, await readPlayer(true), input.data) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return playFailure(error); }
}
