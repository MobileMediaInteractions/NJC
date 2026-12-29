import { z } from "zod";
import { pairingData, pairingRoute } from "@/lib/device-pairing-http";
import { cancelPairing } from "@/lib/device-pairing-service";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return pairingRoute(request, z.object({ deviceSecret: z.string().min(40).max(120) }), ["deviceSecret"], "A device secret is required", async ({ deviceSecret }) => { await cancelPairing(id, deviceSecret); return pairingData({ status: "expired" }); });
}
