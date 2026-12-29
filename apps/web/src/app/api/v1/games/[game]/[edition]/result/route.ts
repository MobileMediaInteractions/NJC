import { NextResponse } from "next/server";
import { limitAction, requestAddress } from "@/lib/action-rate-limit";
import { createResultLink, revokeResultLink } from "@/lib/games/plays";
import { failure, loadEdition, playFailure, readPlayer, sameSite } from "@/lib/games/request";
import { getSiteOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ game: string; edition: string }> };

export async function POST(request: Request, { params }: Context) {
  if (!sameSite(request)) return failure("forbidden", "Share from the Courier’s own site.", 403);
  // Counted by network address, which a whole school or office can share.
  const allowed = await limitAction({ name: "game-result", max: 300, window: "1 h" }, requestAddress(request));
  if (!allowed.ok && allowed.reason === "unavailable") return failure("unavailable", "Result pages can’t be made right now. You can still share the picture.", 503);
  if (!allowed.ok) return failure("slow_down", "That’s a lot of result pages. Try again later, or share the picture instead.", 429);
  try {
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    const { token, snapshot } = await createResultLink(found.edition, await readPlayer(false));
    return NextResponse.json({ data: { url: new URL(`/games/r/${token}`, getSiteOrigin()).toString(), snapshot } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return playFailure(error); }
}
export async function DELETE(request: Request, { params }: Context) {
  if (!sameSite(request)) return failure("forbidden", "Change this from the Courier’s own site.", 403);
  try {
    const found = await loadEdition(params);
    if (found instanceof NextResponse) return found;
    return NextResponse.json({ data: { removed: await revokeResultLink(found.edition, await readPlayer(false)) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return playFailure(error); }
}
