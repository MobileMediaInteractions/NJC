import { z } from "zod";
import { pairingApprover, pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { denyPairing } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, z.object({ claimNonce: z.string().min(48).max(120) }), ["claimNonce"], "This request is invalid", async ({ claimNonce }) => { await denyPairing(id, await pairingApprover(), claimNonce); return pairingData({ status: "denied" }); });
}
