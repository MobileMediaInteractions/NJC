export class PairingRequestError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

/** One call to the pairing service. A lost connection is reported as code "offline". */
export async function pairingCall<T>(path: string, body: unknown, method = "POST"): Promise<T> {
  const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", referrerPolicy: "no-referrer" }).catch(() => null);
  if (!response) throw new PairingRequestError("offline", "You seem to be offline. Reconnect, then try again.");
  const payload = await response.json().catch(() => null) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (!response.ok || payload?.data === undefined) throw new PairingRequestError(payload?.error?.code ?? "unavailable", payload?.error?.message ?? "That didn’t work. Try again.");
  return payload.data;
}

export function formatCode(value: string) {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}
