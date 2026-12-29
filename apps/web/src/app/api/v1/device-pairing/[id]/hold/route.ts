import { z } from "zod";
import { pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { holdPairing } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

/** Keeps a scanned code alive while its owner signs in. Needs the secret inside the QR, not an account. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, z.object({ claimNonce: z.string().min(48).max(120) }), ["claimNonce"], "This sign-in request is invalid", async ({ claimNonce }) => pairingData(await holdPairing(id, claimNonce)));
}
