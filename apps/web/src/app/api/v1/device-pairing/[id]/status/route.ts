import { z } from "zod";
import { pairingApprover, pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { pairingProgress } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

/** Lets the approver see whether the other device finished signing in. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, z.object({ claimNonce: z.string().min(48).max(120) }), ["claimNonce"], "This request is invalid", async ({ claimNonce }) => pairingData(await pairingProgress(id, await pairingApprover(), claimNonce)));
}
