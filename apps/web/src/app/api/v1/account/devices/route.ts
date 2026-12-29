import { z } from "zod";
import { pairingApprover, pairingData, pairingFailure, pairingRoute } from "@/lib/device-pairing-http";
import { PairingError, listDeviceSessions, revokeDeviceSessions } from "@/lib/device-pairing-service";
import { isDevicePairingConfigured } from "@/lib/device-pairing";

export const runtime = "nodejs";

export async function GET() {
  if (!isDevicePairingConfigured()) return pairingFailure("service_not_configured", "Your devices can’t be listed right now.", 503);
  try { return pairingData(await listDeviceSessions((await pairingApprover()).clerkId)); }
  catch (error) { return error instanceof PairingError ? pairingFailure(error.code, error.message, error.status) : pairingFailure("unavailable", "Your devices can’t be listed right now.", 503); }
}

/** Signs out one of the caller's devices, or all of them. */
export function DELETE(request: Request) {
  return pairingRoute(request, z.union([z.object({ id: z.uuid() }), z.object({ all: z.literal(true) })]), [], "Choose a device to sign out", async (input) => {
    const count = await revokeDeviceSessions((await pairingApprover()).clerkId, "id" in input ? input.id : undefined);
    if ("id" in input && !count) return pairingFailure("not_found", "That device is already signed out.", 404);
    return pairingData({ signedOut: count });
  });
}
