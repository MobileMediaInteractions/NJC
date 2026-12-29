import { z } from "zod";
import { pairingApprover, pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { approvePairing } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

const input = z.object({ code: z.string().min(6).max(12), target: z.enum(["tv", "androidtv", "roku", "web"]), claimNonce: z.string().min(48).max(120) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, input, ["code", "target", "claimNonce"], "Enter the matching code", async (value) => pairingData({ approved: true, ...(await approvePairing(request, id, await pairingApprover(), value)) }));
}
