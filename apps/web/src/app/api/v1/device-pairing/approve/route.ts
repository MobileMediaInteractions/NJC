import { z } from "zod";
import { pairingApprover, pairingData, pairingFailure, pairingRoute } from "@/lib/device-pairing-http";
import { approvePairing, claimPairingByCode } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

/** Approves a television from its code in one step. Kept for older clients; browsers must be scanned. */
export function POST(request: Request) {
  return pairingRoute(request, z.object({ code: z.string().min(6).max(12), target: z.enum(["tv", "androidtv", "roku", "web"]) }), ["code", "target"], "Enter the matching code", async ({ code, target }) => {
    const approver = await pairingApprover();
    if (target === "web") return pairingFailure("scan_required", "Browsers can only be signed in by scanning their QR code.", 409);
    const claimed = await claimPairingByCode(request, approver, code);
    if (claimed.target !== target) return pairingFailure("code_mismatch", "No device of that kind is showing that code.", 404);
    return pairingData({ approved: true, ...(await approvePairing(request, claimed.id, approver, { code, target, claimNonce: claimed.claimNonce })) });
  });
}
