import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@harborline/backend/db";
import { limitAction, requestAddress } from "@/lib/action-rate-limit";
import { getAccountIdentity } from "@/lib/auth";
import { betaRedemptionMessages, type BetaRedemptionProblem } from "@/lib/njc-plus-beta-keys";
import { describeBetaKey, redeemBetaKey } from "@/lib/njc-plus-beta-service";

const headers = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
const input = z.object({ action: z.enum(["check", "redeem"]), key: z.string().trim().min(1).max(80) });
const statuses: Partial<Record<BetaRedemptionProblem, number>> = { invalid: 404, wrong_account: 403, not_yet_active: 409, full: 409 };
const failure = (status: number, code: string, message: string, extra?: Record<string, string>) =>
  NextResponse.json({ error: { code, message } }, { status, headers: { ...headers, ...extra } });

export async function POST(request: Request) {
  // The key is only ever read from the body, so it cannot reach access logs or referrers.
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(400, "invalid_request", "Enter the key from your invitation.");
  const account = await getAccountIdentity();
  if (!account) return failure(401, "sign_in_required", "Sign in with a verified email address to use your key.");
  if (!hasDatabase()) return failure(503, "unavailable", "Keys can’t be used right now. Your key is safe; try again shortly.");
  const limits = await Promise.all([
    limitAction({ name: "beta-key-account", max: 12, window: "10 m" }, account.clerkId),
    limitAction({ name: "beta-key-address", max: 40, window: "10 m" }, requestAddress(request)),
  ]);
  const blocked = limits.find((result) => !result.ok);
  if (blocked && !blocked.ok) {
    return blocked.reason === "limited"
      ? failure(429, "rate_limited", "Too many attempts. Wait a few minutes, then try again.", { "Retry-After": String(blocked.retryAfterSeconds) })
      : failure(503, "unavailable", "Keys can’t be used right now. Your key is safe; try again shortly.");
  }
  try {
    const redeemer = { clerkId: account.clerkId, email: account.email };
    const result = parsed.data.action === "check"
      ? await describeBetaKey(parsed.data.key, redeemer)
      : await redeemBetaKey(parsed.data.key, redeemer, request);
    if (!result.ok) return failure(statuses[result.problem] ?? 410, result.problem, betaRedemptionMessages[result.problem]);
    return NextResponse.json({ data: "offer" in result ? { offer: result.offer } : { endsAt: result.endsAt }, meta: { apiVersion: "1" } }, { headers });
  } catch (error) {
    console.error("Beta key request failed", { action: parsed.data.action, name: error instanceof Error ? error.name : "unknown" });
    return failure(500, "failed", "Something went wrong and your key was not used. Try again.");
  }
}
