import { z } from "zod";
import { pairingCodeLifetimeSeconds } from "@/lib/device-pairing";
import { pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { startPairing } from "@/lib/device-pairing-service";
import { getRequestOrigin } from "@/lib/origin";

export const runtime = "nodejs";

const input = z.object({ target: z.enum(["tv", "androidtv", "roku", "web"]), deviceName: z.string().trim().min(1).max(80) });

export function POST(request: Request) {
  return pairingRoute(request, input, ["target", "deviceName"], "Choose a supported target and device name", async ({ target, deviceName }) => {
    const { id, expiresAt, credentials } = await startPairing(request, { target, deviceName });
    const origin = getRequestOrigin(request);
    const verificationUri = `${origin}/login/tv${target === "androidtv" || target === "roku" ? `?target=${target}` : ""}`;
    // One HTTPS address serves both the phone's own camera and the scanner in released apps.
    const complete = `${origin}/login/${target === "web" ? "approve" : "tv"}?${new URLSearchParams({ session: id, code: credentials.userCode, target, nonce: credentials.claimNonce })}`;
    return pairingData({
      id,
      target,
      deviceSecret: credentials.deviceSecret,
      claimNonce: credentials.claimNonce,
      userCode: credentials.userCode,
      verificationUri,
      verificationUriComplete: complete,
      qrImageUrl: `${origin}/api/v1/device-pairing/qr?value=${encodeURIComponent(complete)}`,
      expiresAt: expiresAt.toISOString(),
      lifetimeSeconds: pairingCodeLifetimeSeconds,
      pollIntervalSeconds: 2,
    }, 201);
  });
}
