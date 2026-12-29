import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@harborline/backend/db";
import { getStudioUser } from "@/lib/auth";
import { createBetaKeysInput } from "@/lib/njc-plus-beta-keys";
import { createBetaKeys, revokeBetaKeys } from "@/lib/njc-plus-beta-service";
import { getStudioAccount } from "@/lib/studio-accounts";

// Raw keys appear in exactly one response and must never be cached.
const headers = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" };
const failure = (status: number, code: string, message: string, details?: unknown) =>
  NextResponse.json({ error: { code, message, details } }, { status, headers });

async function requireAdmin() {
  const viewer = await getStudioUser();
  if (viewer?.role !== "admin") return { denied: failure(403, "forbidden", "Administrator access is required") } as const;
  if (!hasDatabase()) return { denied: failure(503, "service_not_configured", "Beta keys are unavailable until the database is connected") } as const;
  return { viewer } as const;
}

export async function POST(request: Request) {
  const { viewer, denied } = await requireAdmin();
  if (denied) return denied;
  const parsed = createBetaKeysInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(400, "invalid_request", parsed.error.issues[0]?.message ?? "Check the key details", parsed.error.flatten());
  if (parsed.data.restrictedClerkId) {
    try { await getStudioAccount(parsed.data.restrictedClerkId); }
    catch { return failure(400, "invalid_account", "The selected account no longer exists. Search for it again."); }
  }
  const result = await createBetaKeys(parsed.data, viewer.id, request);
  if (!result.ok) return failure(400, "invalid_content", result.message);
  return NextResponse.json({ data: { batchId: result.batch.id, name: result.batch.name, keys: result.keys }, meta: { apiVersion: "1", shownOnce: true } }, { status: 201, headers });
}

const revokeInput = z.object({
  action: z.literal("revoke"),
  keyId: z.uuid().optional(),
  batchId: z.uuid().optional(),
  reason: z.string().trim().min(8).max(500),
}).refine((value) => Boolean(value.keyId) !== Boolean(value.batchId), "Choose one key or one group of keys");

export async function PATCH(request: Request) {
  const { viewer, denied } = await requireAdmin();
  if (denied) return denied;
  const parsed = revokeInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(400, "invalid_request", "Choose the keys to withdraw and give a reason of at least 8 characters");
  const revoked = await revokeBetaKeys({ ...parsed.data, actorClerkId: viewer.id, request });
  if (!revoked) return failure(409, "nothing_to_revoke", "There are no unused keys to withdraw here.");
  return NextResponse.json({ data: { revoked }, meta: { apiVersion: "1" } }, { headers });
}
