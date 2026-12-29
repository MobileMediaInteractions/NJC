import { z } from "zod";
import { pairingApprover, pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { claimPairing } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

const input = z.object({ code: z.string().min(6).max(12), target: z.enum(["tv", "androidtv", "roku", "web"]), claimNonce: z.string().min(48).max(120) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, input, ["code", "target", "claimNonce"], "This QR sign-in request is invalid", async (value) => {
    const claimed = await claimPairing(id, await pairingApprover(), value);
    return pairingData({ ...claimed, status: "processing", expiresAt: claimed.expiresAt.toISOString() });
  });
}
