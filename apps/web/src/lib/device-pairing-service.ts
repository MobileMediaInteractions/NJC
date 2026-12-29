import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { and, desc, eq, gt, gte, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { apiAuditLogs, devicePairingRequests, deviceSessions } from "@harborline/backend/schema";
import type { PairingTarget } from "@harborline/contracts";
import {
  createDeviceAccessToken,
  createPairingCredentials,
  describeBrowser,
  deviceSessionLifetimeDays,
  normalizeUserCode,
  pairingApprovalAllowed,
  pairingCodeLifetimeSeconds,
  pairingHash,
  pairingProcessingLifetimeSeconds,
  pairingRequestExpired,
  pairingSignInLifetimeSeconds,
  pairingStartsPerTenMinutes,
  recordPairingApprovalAttempt,
  requesterAddress,
  requesterPlace,
  safePairingHashEqual,
} from "@/lib/device-pairing";
import { getAccountReleaseChannel } from "@/lib/release-channel";
import { hasStudioAccessRole } from "@/lib/site-account";

/**
 * The life of one sign-in request: pending, processing, approved, consumed,
 * denied or expired. Released television apps treat any other value as a
 * refusal, so states are never added here.
 */
export class PairingError extends Error {
  constructor(readonly code: string, message: string, readonly status: number, readonly retryAfter?: number) { super(message); }
}

type Approver = { clerkId: string; name: string };
type Pairing = typeof devicePairingRequests.$inferSelect;
const requests = devicePairingRequests;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const gone = () => new PairingError("pairing_unavailable", "This request has expired or was already used. Get a new code on the other device.", 409);
const missing = () => new PairingError("pairing_not_found", "This sign-in request isn’t available. Get a new code on the other device.", 404);
const after = (seconds: number) => new Date(Date.now() + seconds * 1_000);

async function find(id: string): Promise<Pairing> {
  if (!uuid.test(id)) throw missing();
  const [pairing] = await getDb().select().from(requests).where(eq(requests.id, id)).limit(1);
  if (!pairing) throw missing();
  return pairing;
}

async function findByNonce(id: string, claimNonce: string) {
  const pairing = await find(id);
  if (!safePairingHashEqual(claimNonce, pairing.claimNonceHash)) throw missing();
  return pairing;
}

/**
 * A browser approval creates a full account session. Staff accounts reach the
 * newsroom with that session, so they must complete their own sign-in instead.
 * Televisions only ever receive a viewing credential and stay available.
 */
async function assertMayApprove(target: string, clerkId: string) {
  if (target !== "web") return;
  const user = await (await clerkClient()).users.getUser(clerkId);
  if (hasStudioAccessRole(user.publicMetadata.role))
    throw new PairingError("staff_sign_in_required", "Staff accounts can’t sign in to a browser this way. Sign in on that browser with your usual method.", 403);
}

const details = (pairing: Pairing) => ({ id: pairing.id, target: pairing.target as PairingTarget, deviceName: pairing.deviceName, place: pairing.requesterPlace, requestedAt: pairing.createdAt.toISOString() });

export async function startPairing(request: Request, input: { target: PairingTarget; deviceName: string }) {
  const db = getDb();
  const requesterIpHash = pairingHash(requesterAddress(request));
  const [recent] = await db.select({ count: sql<number>`count(*)::int` }).from(requests)
    .where(and(eq(requests.requesterIpHash, requesterIpHash), gte(requests.createdAt, after(-600))));
  if ((recent?.count ?? 0) >= pairingStartsPerTenMinutes)
    throw new PairingError("rate_limit_exceeded", "Too many codes were requested from this connection. Try again in ten minutes.", 429, 600);
  const credentials = createPairingCredentials();
  const expiresAt = after(pairingCodeLifetimeSeconds);
  const [created] = await db.insert(requests).values({
    target: input.target,
    deviceName: input.target === "web" ? describeBrowser(request.headers.get("user-agent")) : input.deviceName,
    deviceSecretHash: credentials.deviceSecretHash,
    claimNonceHash: credentials.claimNonceHash,
    userCodeHash: credentials.userCodeHash,
    requesterIpHash,
    requesterPlace: requesterPlace(request.headers),
    expiresAt,
  }).returning({ id: requests.id });
  return { id: created!.id, expiresAt, credentials };
}

/**
 * The QR was opened by someone who still has to sign in. Freezes the code so
 * it does not expire under them. Nobody owns the request until it is claimed.
 */
export async function holdPairing(id: string, claimNonce: string) {
  const pairing = await findByNonce(id, claimNonce);
  if (pairingRequestExpired(pairing) || !["pending", "processing"].includes(pairing.status)) throw gone();
  if (pairing.status === "pending")
    await getDb().update(requests).set({ status: "processing", scanStartedAt: new Date(), processingExpiresAt: after(pairingSignInLifetimeSeconds) })
      .where(and(eq(requests.id, id), eq(requests.status, "pending"), gt(requests.expiresAt, new Date())));
  return details(pairing);
}

async function takeOwnership(pairing: Pairing, approver: Approver, claimNonceHash?: string) {
  if (pairingRequestExpired(pairing) || !["pending", "processing"].includes(pairing.status)) throw gone();
  if (pairing.claimedByClerkId && pairing.claimedByClerkId !== approver.clerkId)
    throw new PairingError("pairing_conflict", "Someone else is already confirming this request. If that isn’t you, get a new code.", 409);
  await assertMayApprove(pairing.target, approver.clerkId);
  // Reopening the page continues the same confirmation and never extends it.
  if (pairing.claimedByClerkId === approver.clerkId && !claimNonceHash) return { ...details(pairing), expiresAt: pairing.processingExpiresAt! };
  const processingExpiresAt = after(pairingProcessingLifetimeSeconds);
  const [claimed] = await getDb().update(requests).set({
    status: "processing", claimedByClerkId: approver.clerkId, claimedByName: approver.name, scanStartedAt: new Date(), processingExpiresAt,
    ...(claimNonceHash ? { claimNonceHash } : {}),
  }).where(and(
    eq(requests.id, pairing.id),
    or(and(eq(requests.status, "pending"), gt(requests.expiresAt, new Date())), and(eq(requests.status, "processing"), gt(requests.processingExpiresAt, new Date()))),
    or(isNull(requests.claimedByClerkId), eq(requests.claimedByClerkId, approver.clerkId)),
  )).returning({ id: requests.id });
  if (!claimed) throw new PairingError("pairing_conflict", "Another scan is already being confirmed.", 409);
  return { ...details(pairing), expiresAt: processingExpiresAt };
}

/** Claims a scanned request. The nonce proves the QR itself was read. */
export async function claimPairing(id: string, approver: Approver, input: { code: string; target: string; claimNonce: string }) {
  const pairing = await findByNonce(id, input.claimNonce);
  if (pairing.target !== input.target || !safePairingHashEqual(normalizeUserCode(input.code), pairing.userCodeHash)) throw missing();
  return takeOwnership(pairing, approver);
}

/** Finds a television by the code typed from its screen. Browsers must be scanned. */
export async function claimPairingByCode(request: Request, approver: Approver, code: string) {
  if (!(await pairingApprovalAllowed(approver.clerkId)))
    throw new PairingError("rate_limit_exceeded", "Too many codes were tried. Wait ten minutes, then try again.", 429, 600);
  const [pairing] = await getDb().select().from(requests).where(and(
    eq(requests.userCodeHash, pairingHash(normalizeUserCode(code))),
    or(and(eq(requests.status, "pending"), gt(requests.expiresAt, new Date())), and(eq(requests.status, "processing"), gt(requests.processingExpiresAt, new Date()))),
  )).orderBy(desc(requests.createdAt)).limit(1);
  await recordPairingApprovalAttempt(approver.clerkId, request, Boolean(pairing && pairing.target !== "web"));
  if (!pairing) throw new PairingError("code_mismatch", "No device is showing that code. Codes change every minute, so check the screen again.", 404);
  if (pairing.target === "web") throw new PairingError("scan_required", "Browsers can only be signed in by scanning their QR code.", 409);
  const fresh = createPairingCredentials();
  return { ...(await takeOwnership(pairing, approver, fresh.claimNonceHash)), claimNonce: fresh.claimNonce };
}

export async function approvePairing(request: Request, id: string, approver: Approver, input: { code: string; target: string; claimNonce: string }) {
  if (!(await pairingApprovalAllowed(approver.clerkId)))
    throw new PairingError("rate_limit_exceeded", "Too many attempts. Wait ten minutes, then try again.", 429, 600);
  const pairing = await find(id);
  if (pairing.target !== input.target) throw missing();
  // A repeated tap after a lost response is a success, not an error.
  if (["approved", "consumed"].includes(pairing.status) && pairing.approvedByClerkId === approver.clerkId && safePairingHashEqual(input.claimNonce, pairing.claimNonceHash)) return details(pairing);
  if (pairing.status !== "processing" || pairingRequestExpired(pairing)) throw gone();
  if (pairing.claimedByClerkId !== approver.clerkId || !safePairingHashEqual(input.claimNonce, pairing.claimNonceHash))
    throw new PairingError("pairing_claim_mismatch", "This request is being confirmed by another account.", 409);
  if (pairing.approvalAttempts >= 5) throw new PairingError("pairing_locked", "The wrong code was entered too many times. Get a new code on the other device.", 429);
  if (!safePairingHashEqual(normalizeUserCode(input.code), pairing.userCodeHash)) {
    await recordPairingApprovalAttempt(approver.clerkId, request, false);
    await getDb().update(requests).set({ approvalAttempts: sql`${requests.approvalAttempts} + 1` }).where(and(eq(requests.id, id), eq(requests.status, "processing")));
    throw new PairingError("code_mismatch", "That isn’t the code on the other device. If you didn’t start this, decline it.", 400);
  }
  await assertMayApprove(pairing.target, approver.clerkId);
  await recordPairingApprovalAttempt(approver.clerkId, request, true);
  const [approved] = await getDb().update(requests).set({ status: "approved", approvedByClerkId: approver.clerkId, approvedByName: approver.name, approvedAt: new Date() })
    .where(and(eq(requests.id, id), eq(requests.status, "processing"), eq(requests.claimedByClerkId, approver.clerkId), gt(requests.processingExpiresAt, new Date()), lt(requests.approvalAttempts, 5)))
    .returning();
  if (!approved) throw gone();
  return details(approved);
}

export async function denyPairing(id: string, approver: Approver, claimNonce: string) {
  const pairing = await findByNonce(id, claimNonce);
  if (pairing.status === "denied" && pairing.claimedByClerkId === approver.clerkId) return;
  // Declining also works while the approval has not yet been collected.
  const [denied] = await getDb().update(requests).set({ status: "denied" })
    .where(and(eq(requests.id, id), eq(requests.claimedByClerkId, approver.clerkId), or(eq(requests.status, "processing"), eq(requests.status, "approved"))))
    .returning({ id: requests.id });
  if (!denied) throw new PairingError("pairing_unavailable", "This request already ended, so there is nothing to decline.", 409);
}

/** Tells the approver whether the other device finished. */
export async function pairingProgress(id: string, approver: Approver, claimNonce: string) {
  const pairing = await findByNonce(id, claimNonce);
  if (pairing.claimedByClerkId !== approver.clerkId) throw missing();
  const lapsed = pairing.status === "approved" ? pairing.approvedAt! < after(-pairingProcessingLifetimeSeconds) : pairing.status === "processing" && pairingRequestExpired(pairing);
  return { status: lapsed ? "expired" : pairing.status };
}

/** The waiting device closed its sign-in screen, so its code stops working at once. */
export async function cancelPairing(id: string, deviceSecret: string) {
  const pairing = await find(id);
  if (!safePairingHashEqual(deviceSecret, pairing.deviceSecretHash)) throw missing();
  await getDb().update(requests).set({ status: "expired" }).where(and(eq(requests.id, id), or(eq(requests.status, "pending"), eq(requests.status, "processing"), eq(requests.status, "approved"))));
}

export async function pollPairing(id: string, deviceSecret: string) {
  const db = getDb();
  const pairing = await find(id);
  if (!safePairingHashEqual(deviceSecret, pairing.deviceSecretHash)) throw missing();
  const abandoned = pairing.status === "approved" && pairing.approvedAt && pairing.approvedAt < after(-pairingProcessingLifetimeSeconds);
  if (abandoned || (["pending", "processing"].includes(pairing.status) && pairingRequestExpired(pairing))) {
    await db.update(requests).set({ status: "expired" }).where(and(eq(requests.id, id), eq(requests.status, pairing.status)));
    return { status: "expired" };
  }
  if (pairing.status !== "approved")
    return { status: pairing.status, expiresAt: (pairing.status === "processing" && pairing.processingExpiresAt ? pairing.processingExpiresAt : pairing.expiresAt).toISOString() };

  const [claimed] = await db.update(requests).set({ status: "consumed", consumedAt: new Date() }).where(and(eq(requests.id, id), eq(requests.status, "approved"))).returning();
  if (!claimed?.approvedByClerkId) return { status: "consumed" };
  try {
    if (claimed.target === "web") {
      await assertMayApprove("web", claimed.approvedByClerkId);
      const token = await (await clerkClient()).signInTokens.createSignInToken({ userId: claimed.approvedByClerkId, expiresInSeconds: 90 });
      return { status: "approved", ticket: token.token, account: { name: claimed.approvedByName ?? "" }, expiresAt: after(90).toISOString() };
    }
    const access = createDeviceAccessToken();
    const platform = claimed.target === "roku" ? "roku" : claimed.target === "androidtv" ? "androidtv" : "tvos";
    const expiresAt = after(deviceSessionLifetimeDays * 86_400);
    const name = claimed.approvedByName ?? "The New Jersey Courier reader";
    const releaseChannel = await getAccountReleaseChannel(claimed.approvedByClerkId);
    await db.insert(deviceSessions).values({ tokenHash: access.tokenHash, userClerkId: claimed.approvedByClerkId, displayName: name, platform, deviceName: claimed.deviceName, place: claimed.requesterPlace, expiresAt });
    return { status: "approved", accessToken: access.rawToken, account: { name, platform, releaseChannel }, expiresAt: expiresAt.toISOString() };
  } catch (error) {
    if (error instanceof PairingError) { await db.update(requests).set({ status: "denied" }).where(eq(requests.id, id)); return { status: "denied" }; }
    await db.update(requests).set({ status: "approved", consumedAt: null }).where(and(eq(requests.id, id), eq(requests.status, "consumed")));
    console.error("Pairing exchange failed", error instanceof Error ? error.message : "unknown");
    throw new PairingError("exchange_failed", "Sign-in could not finish. It will be tried again.", 503);
  }
}

export async function listDeviceSessions(clerkId: string) {
  const rows = await getDb().select({ id: deviceSessions.id, deviceName: deviceSessions.deviceName, platform: deviceSessions.platform, place: deviceSessions.place, createdAt: deviceSessions.createdAt, lastSeenAt: deviceSessions.lastSeenAt, expiresAt: deviceSessions.expiresAt })
    .from(deviceSessions).where(and(eq(deviceSessions.userClerkId, clerkId), isNull(deviceSessions.revokedAt), gt(deviceSessions.expiresAt, new Date()))).orderBy(desc(deviceSessions.lastSeenAt)).limit(100);
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString(), lastSeenAt: row.lastSeenAt.toISOString(), expiresAt: row.expiresAt.toISOString() }));
}

/** Signs out one device, or every device when no id is given. Only the owner's rows can match. */
export async function revokeDeviceSessions(clerkId: string, id?: string) {
  if (id !== undefined && !uuid.test(id)) return 0;
  const db = getDb();
  return db.transaction(async (tx) => {
    const revoked = await tx.update(deviceSessions).set({ revokedAt: new Date() })
      .where(and(eq(deviceSessions.userClerkId, clerkId), isNull(deviceSessions.revokedAt), ...(id ? [eq(deviceSessions.id, id)] : [])))
      .returning({ id: deviceSessions.id, platform: deviceSessions.platform });
    if (revoked.length) await tx.insert(apiAuditLogs).values({ actorClerkId: clerkId, event: "device_session.revoked", metadata: { count: revoked.length, all: !id, platforms: [...new Set(revoked.map((row) => row.platform))] } });
    return revoked.length;
  });
}

