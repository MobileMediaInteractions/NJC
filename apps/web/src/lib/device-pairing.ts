import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, gte, isNull, sql } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { apiAuditLogs, deviceSessions } from "@harborline/backend/schema";

const codeAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const pairingCodeLifetimeSeconds = 60;
export const pairingProcessingLifetimeSeconds = 120;
/** Time a scanned request waits while its owner signs in on the phone. */
export const pairingSignInLifetimeSeconds = 300;
/** New codes one connection may ask for in ten minutes. A screen left open uses about ten. */
export const pairingStartsPerTenMinutes = 30;
export const deviceSessionLifetimeDays = 90;

export function isValidPairingQrValue(value: string, qrOrigin: string) {
  try {
    const parsed = new URL(value);
    const session = parsed.searchParams.get("session") ?? "";
    const code = parsed.searchParams.get("code") ?? "";
    const target = parsed.searchParams.get("target") ?? "";
    const nonce = parsed.searchParams.get("nonce") ?? "";
    const validPayload =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        session,
      ) &&
      /^[2-9A-HJ-NP-Z]{3}-[2-9A-HJ-NP-Z]{3}$/.test(code) &&
      /^hln_claim_[A-Za-z0-9_-]{40,}$/.test(nonce);
    if (!validPayload) return false;
    if (parsed.protocol === "harborline:")
      return parsed.host === "pair" && target === "web";
    const local = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    return (
      (parsed.protocol === "https:" || (parsed.protocol === "http:" && local)) &&
      parsed.origin === new URL(qrOrigin).origin &&
      ((parsed.pathname === "/login/tv" && ["tv", "androidtv", "roku"].includes(target)) ||
        (parsed.pathname === "/login/approve" && target === "web"))
    );
  } catch {
    return false;
  }
}

export function normalizeDevicePayload(
  value: unknown,
  expectedKeys: readonly string[],
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const input = value as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...input };

  for (const key of expectedKeys) {
    if (normalized[key] !== undefined) continue;
    const snakeCase = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    const alias = [key.toLowerCase(), snakeCase].find(
      (candidate) => input[candidate] !== undefined,
    );
    if (alias) normalized[key] = input[alias];
  }

  return normalized;
}

function pairingPepper() {
  const value = process.env.DEVICE_PAIRING_PEPPER;
  if (!value) throw new Error("DEVICE_PAIRING_PEPPER is not configured");
  return value;
}

export function isDevicePairingConfigured() {
  return hasDatabase() && Boolean(process.env.DEVICE_PAIRING_PEPPER);
}

export function pairingHash(value: string) {
  return createHmac("sha256", pairingPepper()).update(value).digest("hex");
}

export function safePairingHashEqual(value: string, expectedHash: string) {
  const actual = Buffer.from(pairingHash(value), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function normalizeUserCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatUserCode(value: string) {
  const normalized = normalizeUserCode(value).slice(0, 6);
  return normalized.length > 3
    ? `${normalized.slice(0, 3)}-${normalized.slice(3)}`
    : normalized;
}

export function createPairingCredentials() {
  let userCode = "";
  const bytes = randomBytes(6);
  for (const byte of bytes)
    userCode += codeAlphabet[byte % codeAlphabet.length];
  const deviceSecret = `hln_pair_${randomBytes(32).toString("base64url")}`;
  const claimNonce = `hln_claim_${randomBytes(32).toString("base64url")}`;
  return {
    deviceSecret,
    deviceSecretHash: pairingHash(deviceSecret),
    claimNonce,
    claimNonceHash: pairingHash(claimNonce),
    userCode: formatUserCode(userCode),
    userCodeHash: pairingHash(userCode),
  };
}

export function pairingRequestExpired(
  pairing: { status: string; expiresAt: Date; processingExpiresAt?: Date | null },
  now = new Date(),
) {
  return pairing.status === "processing"
    ? !pairing.processingExpiresAt || pairing.processingExpiresAt <= now
    : pairing.expiresAt <= now;
}

/** Names the browser asking to sign in, from its own user agent. */
export function describeBrowser(userAgent: string | null) {
  const agent = userAgent ?? "";
  const browser = /Edg\//.test(agent) ? "Edge" : /OPR\//.test(agent) ? "Opera" : /SamsungBrowser/.test(agent) ? "Samsung Internet" : /Firefox\/|FxiOS/.test(agent) ? "Firefox" : /Chrome\/|CriOS/.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "A browser";
  const system = /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : /Android/.test(agent) ? "Android" : /CrOS/.test(agent) ? "Chromebook" : /Mac OS X|Macintosh/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : /Linux/.test(agent) ? "Linux" : "";
  return system ? `${browser} on ${system}` : browser;
}

const regionNames: Record<string, string> = { NJ: "New Jersey", NY: "New York", PA: "Pennsylvania", CT: "Connecticut", DE: "Delaware" };

/** City-level place supplied by the hosting network, or null. Used so people can spot a stranger's request. */
export function requesterPlace(headers: Headers) {
  const read = (name: string) => { try { return decodeURIComponent(headers.get(name) ?? "").replace(/[^\p{L}\p{M}\s.'-]/gu, "").trim().slice(0, 60); } catch { return ""; } };
  const country = read("x-vercel-ip-country");
  const region = (headers.get("x-vercel-ip-country-region") ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 6);
  const area = country === "US" ? regionNames[region] ?? region : country;
  return [read("x-vercel-ip-city"), area].filter(Boolean).join(", ") || null;
}

export function createDeviceAccessToken() {
  const rawToken = `hln_device_${randomBytes(40).toString("base64url")}`;
  return { rawToken, tokenHash: pairingHash(rawToken) };
}

export function requesterAddress(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function pairingApprovalAllowed(actorClerkId: string) {
  const [recent] = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(apiAuditLogs)
    .where(
      and(
        eq(apiAuditLogs.actorClerkId, actorClerkId),
        eq(apiAuditLogs.event, "device_pairing.approval_attempt"),
        gte(apiAuditLogs.createdAt, new Date(Date.now() - 10 * 60_000)),
      ),
    );
  return (recent?.count ?? 0) < 10;
}

export async function recordPairingApprovalAttempt(
  actorClerkId: string,
  request: Request,
  matched: boolean,
) {
  await getDb()
    .insert(apiAuditLogs)
    .values({
      actorClerkId,
      event: "device_pairing.approval_attempt",
      ipAddress: requesterAddress(request),
      userAgent: request.headers.get("user-agent"),
      metadata: { matched },
    });
}

export async function authenticateDeviceRequest(request: Request) {
  if (!isDevicePairingConfigured()) return null;
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (!token?.startsWith("hln_device_")) return null;
  const [session] = await getDb()
    .select()
    .from(deviceSessions)
    .where(
      and(
        eq(deviceSessions.tokenHash, pairingHash(token)),
        isNull(deviceSessions.revokedAt),
        gt(deviceSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!session) return null;
  await getDb()
    .update(deviceSessions)
    .set({ lastSeenAt: new Date() })
    .where(eq(deviceSessions.id, session.id));
  return session;
}
