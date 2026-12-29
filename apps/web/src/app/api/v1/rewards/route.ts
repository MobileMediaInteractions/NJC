import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@harborline/backend/db";
import { gameIds } from "@/games/registry";
import { limitAction } from "@/lib/action-rate-limit";
import { getOptionalAccountId } from "@/lib/auth";
import { failure, sameSite } from "@/lib/games/request";
import { applyItem, convert, redeem, WalletError } from "@/lib/games/wallet";

export const dynamic = "force-dynamic";
const key = z.string().regex(/^[\w-]{16,64}$/);
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("redeem"), itemId: z.uuid(), cost: z.number().int().positive(), key }),
  z.object({ action: z.literal("use"), purchaseId: z.uuid(), game: z.enum(gameIds).optional(), off: z.boolean().optional() }),
  z.object({ action: z.literal("convert"), credits: z.number().int().min(1).max(1000), rate: z.number().int().positive(), key }),
]);

export async function POST(request: Request) {
  if (!sameSite(request)) return failure("forbidden", "Use rewards from the Courier’s own site.", 403);
  if (!hasDatabase()) return failure("unavailable", "Rewards aren’t available right now.", 503);
  const user = await getOptionalAccountId();
  if (!user) return failure("unauthorized", "Sign in to use your rewards.", 401);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("invalid_request", "That request wasn’t understood.", 400);
  if (!(await limitAction({ name: "rewards", max: 30, window: "1 m" }, user)).ok) return failure("slow_down", "Too many tries at once. Wait a minute.", 429);
  const value = parsed.data;
  try {
    const data = value.action === "redeem" ? await redeem(user, value.itemId, value.cost, value.key) : value.action === "use" ? await applyItem(user, value.purchaseId, { game: value.game, off: value.off }) : await convert(user, value.credits, value.rate, value.key);
    return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof WalletError) return failure(error.code, error.message, error.status);
    console.error("A rewards request failed", error); return failure("failed", "Nothing was spent. Try again.", 500);
  }
}
