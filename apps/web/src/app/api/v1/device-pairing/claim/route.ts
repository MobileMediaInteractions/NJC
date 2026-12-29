import { z } from "zod";
import { pairingApprover, pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { claimPairingByCode } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

/** Starts confirming a television from the code typed off its screen. */
export function POST(request: Request) {
  return pairingRoute(request, z.object({ code: z.string().min(6).max(12) }), ["code"], "Enter the six characters shown on your TV", async ({ code }) => {
    const claimed = await claimPairingByCode(request, await pairingApprover(), code);
    return pairingData({ ...claimed, status: "processing", expiresAt: claimed.expiresAt.toISOString() });
  });
}
