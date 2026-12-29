import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { failure, sameSite } from "@/lib/games/request";
import { findPlayers, gamesViewer, runStudioAction, studioGamesInput, StudioGamesError, WalletError, canRunEconomy } from "@/lib/games/studio";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameSite(request)) return failure("forbidden", "Use Games Studio on the Courier’s own site.", 403);
  const viewer = await gamesViewer(); if (!viewer) return failure("forbidden", "Your role can’t change Courier Games.", 403);
  if (!hasDatabase()) return failure("unavailable", "The database isn’t connected.", 503);
  const parsed = studioGamesInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("invalid_request", parsed.error.issues[0]?.message ?? "Check the form.", 400);
  try { const data = await runStudioAction(request, viewer, parsed.data); if (parsed.data.action === "settings") revalidatePath("/", "layout"); return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    if (error instanceof StudioGamesError) return NextResponse.json({ error: { code: error.code, message: error.message, details: error.details } }, { status: error.status });
    if (error instanceof WalletError) return failure(error.code, error.message, error.status);
    console.error("A Games Studio change failed", error); return failure("failed", "Nothing was changed. Try again.", 500);
  }
}
/** Player lookup. Administrators only, because it shows an account's balance and purchases. */
export async function GET(request: Request) {
  const viewer = await gamesViewer(); if (!viewer || !canRunEconomy(viewer.role)) return failure("forbidden", "Only an administrator can look up players.", 403);
  return NextResponse.json({ data: await findPlayers(new URL(request.url).searchParams.get("player") ?? "") }, { headers: { "Cache-Control": "no-store" } });
}
