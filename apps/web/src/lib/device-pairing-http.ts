import "server-only";

import { NextResponse } from "next/server";
import type { z } from "zod";
import { getAccountIdentity } from "@/lib/auth";
import { isDevicePairingConfigured, normalizeDevicePayload } from "@/lib/device-pairing";
import { PairingError } from "@/lib/device-pairing-service";

const headers = { "Cache-Control": "no-store" };
export const pairingData = (data: unknown, status = 200) => NextResponse.json({ data, meta: { apiVersion: "1" } }, { status, headers });
export const pairingFailure = (code: string, message: string, status: number, retryAfter?: number) =>
  NextResponse.json({ error: { code, message } }, { status, headers: retryAfter ? { ...headers, "Retry-After": String(retryAfter) } : headers });

/** Runs one pairing action with the shared checks, so no route can forget one. */
export async function pairingRoute<S extends z.ZodType>(request: Request, schema: S, keys: string[], invalid: string, run: (input: z.infer<S>) => Promise<NextResponse>) {
  if (!isDevicePairingConfigured()) return pairingFailure("service_not_configured", "Signing in with another device isn’t available right now.", 503);
  const parsed = schema.safeParse(normalizeDevicePayload(await request.json().catch(() => null), keys));
  if (!parsed.success) return pairingFailure("invalid_request", invalid, 400);
  try { return await run(parsed.data); }
  catch (error) {
    if (error instanceof PairingError) return pairingFailure(error.code, error.message, error.status, error.retryAfter);
    console.error("Device pairing failed", error instanceof Error ? error.message : "unknown");
    return pairingFailure("unavailable", "Sign-in is unavailable right now. Try again shortly.", 503);
  }
}

export async function pairingApprover() {
  const identity = await getAccountIdentity().catch(() => null);
  if (!identity) throw new PairingError("unauthorized", "Sign in with a verified account first.", 401);
  return identity;
}
