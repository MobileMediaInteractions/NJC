import "server-only";

import { and, count, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import {
  premiumBetaKeyBatches,
  premiumBetaKeys,
  premiumBetaTesterGrants,
  premiumContent,
  premiumEntitlements,
  premiumSubscriptions,
} from "@harborline/backend/schema";
import { writePremiumAudit } from "@/lib/njc-plus";
import { getInvitedBetaTesterLimit } from "@/lib/njc-plus-beta";
import {
  betaKeyState,
  type BetaRedemptionProblem,
  type CreateBetaKeysInput,
} from "@/lib/njc-plus-beta-keys";
import { generateBetaKey, hashBetaKey, normalizeBetaKey } from "@/lib/njc-plus-beta-key-secret";

type Database = ReturnType<typeof getDb>;
export type BetaTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type BetaGrant = typeof premiumBetaTesterGrants.$inferSelect;
type Terms = Pick<BetaGrant, "featureKeys" | "premiumContentIncluded" | "contentIds" | "showMemberBranding">;

/** Serializes every change that could take or free a beta place. */
async function lockBetaPlaces(tx: BetaTransaction) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('njc_plus_invited_beta'))`);
}

export async function countBetaPlaces(db: Pick<Database, "select">, now = new Date()) {
  const [row] = await db.select({ value: count() }).from(premiumBetaTesterGrants).where(and(
    inArray(premiumBetaTesterGrants.status, ["active", "paused"]),
    gt(premiumBetaTesterGrants.endsAt, now),
  ));
  return Number(row?.value ?? 0);
}

/**
 * The only way an invited beta grant is created, whether an administrator
 * grants it or a reader redeems a key. Eligibility, capacity, the grant and
 * its audit entry succeed or fail together.
 */
export async function grantInvitedBeta(tx: BetaTransaction, input: {
  request?: Request;
  userClerkId: string;
  invitedByClerkId: string;
  actorClerkId: string;
  terms: Terms;
  startsAt: Date;
  endsAt: Date;
  reason: string;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: true; grant: BetaGrant } | { ok: false; problem: BetaRedemptionProblem }> {
  await lockBetaPlaces(tx);
  const now = new Date();
  await tx.update(premiumBetaTesterGrants).set({ status: "expired", updatedAt: now }).where(and(
    eq(premiumBetaTesterGrants.userClerkId, input.userClerkId),
    inArray(premiumBetaTesterGrants.status, ["active", "paused"]),
    lte(premiumBetaTesterGrants.endsAt, now),
  ));
  const [subscriptions, entitlements, [current]] = [
    await tx.select({ id: premiumSubscriptions.id }).from(premiumSubscriptions).where(and(
      eq(premiumSubscriptions.userClerkId, input.userClerkId),
      inArray(premiumSubscriptions.status, ["active", "trialing"]),
      or(isNull(premiumSubscriptions.currentPeriodEndsAt), gt(premiumSubscriptions.currentPeriodEndsAt, now)),
    )).limit(1),
    await tx.select({ id: premiumEntitlements.id }).from(premiumEntitlements).where(and(
      eq(premiumEntitlements.userClerkId, input.userClerkId),
      eq(premiumEntitlements.status, "active"),
      lte(premiumEntitlements.startsAt, now),
      or(isNull(premiumEntitlements.endsAt), gt(premiumEntitlements.endsAt, now)),
      inArray(premiumEntitlements.scopeType, ["product", "tier"]),
    )).limit(1),
    await tx.select().from(premiumBetaTesterGrants).where(and(
      eq(premiumBetaTesterGrants.userClerkId, input.userClerkId),
      inArray(premiumBetaTesterGrants.status, ["active", "paused"]),
    )).limit(1),
  ];
  if (subscriptions.length || entitlements.length) return { ok: false, problem: "already_member" };
  if (current) return { ok: false, problem: current.status === "paused" ? "paused" : "already_testing" };
  if (await countBetaPlaces(tx, now) >= getInvitedBetaTesterLimit()) return { ok: false, problem: "full" };
  const [grant] = await tx.insert(premiumBetaTesterGrants).values({
    userClerkId: input.userClerkId,
    featureKeys: [...new Set(input.terms.featureKeys)],
    premiumContentIncluded: input.terms.premiumContentIncluded,
    contentIds: [...new Set(input.terms.contentIds)],
    showMemberBranding: input.terms.showMemberBranding,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    invitedByClerkId: input.invitedByClerkId,
    reason: input.reason,
    metadata: input.metadata ?? {},
  }).returning();
  await writePremiumAudit({
    tx,
    request: input.request,
    actorClerkId: input.actorClerkId,
    action: "invited_beta.granted",
    targetType: "beta_tester_grant",
    targetId: grant.id,
    reason: input.reason,
    metadata: {
      userClerkId: input.userClerkId,
      featureKeys: grant.featureKeys,
      premiumContentIncluded: grant.premiumContentIncluded,
      showMemberBranding: grant.showMemberBranding,
      startsAt: grant.startsAt,
      endsAt: grant.endsAt,
      ...input.metadata,
    },
  });
  return { ok: true, grant };
}

/** Changes to an existing grant. Ended grants stay ended; a new invitation is a new grant. */
export async function changeBetaGrant(input: {
  request: Request;
  grantId: string;
  actorClerkId: string;
  reason: string;
  change:
    | { kind: "pause" } | { kind: "resume" } | { kind: "revoke" }
    | { kind: "update"; terms: Terms; startsAt: Date; endsAt: Date };
}): Promise<{ ok: true; grant: BetaGrant } | { ok: false; code: "not_found" | "ended"; message: string }> {
  return getDb().transaction(async (tx) => {
    await lockBetaPlaces(tx);
    const now = new Date();
    const [current] = await tx.select().from(premiumBetaTesterGrants).where(eq(premiumBetaTesterGrants.id, input.grantId)).for("update").limit(1);
    if (!current) return { ok: false, code: "not_found", message: "That beta grant no longer exists." } as const;
    if (!["active", "paused"].includes(current.status) || (current.endsAt <= now && input.change.kind !== "revoke")) {
      return { ok: false, code: "ended", message: "This beta access has already ended. Invite the account again instead." } as const;
    }
    const { change } = input;
    const values = change.kind === "pause"
      ? { status: "paused", pausedAt: now }
      : change.kind === "resume"
        ? { status: "active", pausedAt: null }
        : change.kind === "revoke"
          ? { status: "revoked", revokedAt: now, revokedByClerkId: input.actorClerkId }
          : {
              ...change.terms,
              featureKeys: [...new Set(change.terms.featureKeys)],
              contentIds: [...new Set(change.terms.contentIds)],
              startsAt: change.startsAt,
              endsAt: change.endsAt,
              metadata: { ...current.metadata, lastAdjustmentReason: input.reason, lastAdjustedBy: input.actorClerkId },
            };
    const [grant] = await tx.update(premiumBetaTesterGrants).set({ ...values, updatedAt: now }).where(eq(premiumBetaTesterGrants.id, current.id)).returning();
    await writePremiumAudit({
      tx,
      request: input.request,
      actorClerkId: input.actorClerkId,
      action: `invited_beta.${change.kind === "update" ? "updated" : change.kind}`,
      targetType: "beta_tester_grant",
      targetId: grant.id,
      reason: input.reason,
      metadata: { userClerkId: grant.userClerkId, fromStatus: current.status, previousEndsAt: current.endsAt, endsAt: grant.endsAt },
    });
    return { ok: true, grant } as const;
  });
}

export async function createBetaKeys(input: CreateBetaKeysInput, actorClerkId: string, request: Request) {
  const contentIds = [...new Set(input.premiumContentIncluded ? [] : input.contentIds)];
  const keys = Array.from({ length: input.count }, generateBetaKey);
  return getDb().transaction(async (tx) => {
    if (contentIds.length) {
      const found = await tx.select({ id: premiumContent.id }).from(premiumContent).where(inArray(premiumContent.id, contentIds));
      if (found.length !== contentIds.length) return { ok: false, message: "One of the selected titles no longer exists." } as const;
    }
    const [batch] = await tx.insert(premiumBetaKeyBatches).values({
      name: input.name,
      featureKeys: [...new Set(input.featureKeys)],
      premiumContentIncluded: input.premiumContentIncluded,
      contentIds,
      showMemberBranding: input.showMemberBranding,
      accessDays: input.accessDays,
      activatesAt: input.activatesAt ? new Date(input.activatesAt) : new Date(),
      redeemBy: new Date(input.redeemBy),
      reason: input.reason,
      createdByClerkId: actorClerkId,
    }).returning();
    const rows = await tx.insert(premiumBetaKeys).values(keys.map((key, index) => {
      const normalized = normalizeBetaKey(key)!;
      return {
        batchId: batch.id,
        keyHash: hashBetaKey(normalized),
        hint: normalized.slice(-4),
        restrictedEmail: input.recipients[index] ?? null,
        restrictedClerkId: input.restrictedClerkId ?? null,
      };
    })).returning({ id: premiumBetaKeys.id });
    await writePremiumAudit({
      tx, request, actorClerkId, action: "beta_keys.created", targetType: "beta_key_batch", targetId: batch.id, reason: input.reason,
      metadata: { name: batch.name, count: rows.length, restricted: Boolean(input.recipients.length || input.restrictedClerkId), accessDays: batch.accessDays, redeemBy: batch.redeemBy },
    });
    return {
      ok: true,
      batch,
      keys: keys.map((key, index) => ({ id: rows[index].id, key, restrictedEmail: input.recipients[index] ?? null })),
    } as const;
  });
}

/** Withdraws unused keys: one, or every unused key in a batch. Redeemed keys are untouched. */
export async function revokeBetaKeys(input: { keyId?: string; batchId?: string; actorClerkId: string; reason: string; request: Request }) {
  const target = input.keyId ? eq(premiumBetaKeys.id, input.keyId) : eq(premiumBetaKeys.batchId, input.batchId!);
  return getDb().transaction(async (tx) => {
    const rows = await tx.update(premiumBetaKeys)
      .set({ revokedAt: new Date(), revokedByClerkId: input.actorClerkId })
      .where(and(target, isNull(premiumBetaKeys.redeemedAt), isNull(premiumBetaKeys.revokedAt)))
      .returning({ id: premiumBetaKeys.id });
    if (rows.length) {
      await writePremiumAudit({
        tx, request: input.request, actorClerkId: input.actorClerkId, action: "beta_keys.revoked",
        targetType: input.keyId ? "beta_key" : "beta_key_batch", targetId: (input.keyId ?? input.batchId)!, reason: input.reason,
        metadata: { count: rows.length },
      });
    }
    return rows.length;
  });
}

type Redeemer = { clerkId: string; email: string };
export type BetaKeyOffer = {
  featureKeys: string[];
  premiumContentIncluded: boolean;
  titles: string[];
  accessDays: number;
  redeemBy: Date;
};
type KeyLookup =
  | { ok: false; problem: BetaRedemptionProblem }
  | { ok: true; key: typeof premiumBetaKeys.$inferSelect; batch: typeof premiumBetaKeyBatches.$inferSelect };

async function findRedeemableKey(db: Pick<BetaTransaction, "select">, value: string, redeemer: Redeemer, lock: boolean): Promise<KeyLookup> {
  const normalized = normalizeBetaKey(value);
  if (!normalized) return { ok: false, problem: "invalid" };
  const query = db.select().from(premiumBetaKeys).where(eq(premiumBetaKeys.keyHash, hashBetaKey(normalized))).limit(1);
  const [key] = await (lock ? query.for("update") : query);
  if (!key) return { ok: false, problem: "invalid" };
  const [batch] = await db.select().from(premiumBetaKeyBatches).where(eq(premiumBetaKeyBatches.id, key.batchId)).limit(1);
  const state = betaKeyState(key, batch);
  if (state === "redeemed") return { ok: false, problem: "already_used" };
  // Ownership is checked before anything else about the key is disclosed.
  if (key.restrictedClerkId && key.restrictedClerkId !== redeemer.clerkId) return { ok: false, problem: "wrong_account" };
  if (key.restrictedEmail && key.restrictedEmail !== redeemer.email.toLowerCase()) return { ok: false, problem: "wrong_account" };
  if (state === "revoked") return { ok: false, problem: "revoked" };
  if (state === "expired") return { ok: false, problem: "expired" };
  if (state === "generated") return { ok: false, problem: "not_yet_active" };
  return { ok: true, key, batch };
}

/** Describes what a key opens, without using it. */
export async function describeBetaKey(value: string, redeemer: Redeemer): Promise<{ ok: true; offer: BetaKeyOffer } | { ok: false; problem: BetaRedemptionProblem }> {
  const db = getDb();
  const found = await findRedeemableKey(db, value, redeemer, false);
  if (!found.ok) return found;
  const titles = found.batch.contentIds.length
    ? await db.select({ title: premiumContent.title }).from(premiumContent).where(inArray(premiumContent.id, found.batch.contentIds)).orderBy(desc(premiumContent.updatedAt))
    : [];
  return {
    ok: true,
    offer: {
      featureKeys: found.batch.featureKeys,
      premiumContentIncluded: found.batch.premiumContentIncluded,
      titles: titles.map((row) => row.title),
      accessDays: found.batch.accessDays,
      redeemBy: found.batch.redeemBy,
    },
  };
}

/** Uses a key once. A failed attempt leaves the key unused. */
export async function redeemBetaKey(value: string, redeemer: Redeemer, request: Request): Promise<{ ok: true; endsAt: Date } | { ok: false; problem: BetaRedemptionProblem }> {
  return getDb().transaction(async (tx) => {
    // Same lock order as every other grant change, so redemptions cannot deadlock.
    await lockBetaPlaces(tx);
    const found = await findRedeemableKey(tx, value, redeemer, true);
    if (!found.ok) {
      const normalized = normalizeBetaKey(value);
      if (found.problem === "already_used" && normalized) {
        // A retried request from the person who used the key is a success, not an error.
        const [own] = await tx.select({ endsAt: premiumBetaTesterGrants.endsAt }).from(premiumBetaKeys)
          .innerJoin(premiumBetaTesterGrants, eq(premiumBetaTesterGrants.id, premiumBetaKeys.grantId))
          .where(and(
            eq(premiumBetaKeys.keyHash, hashBetaKey(normalized)),
            eq(premiumBetaKeys.redeemedByClerkId, redeemer.clerkId),
            eq(premiumBetaTesterGrants.status, "active"),
            gt(premiumBetaTesterGrants.endsAt, new Date()),
          )).limit(1);
        if (own) return { ok: true, endsAt: own.endsAt } as const;
      }
      return found;
    }
    const now = new Date();
    const result = await grantInvitedBeta(tx, {
      request,
      userClerkId: redeemer.clerkId,
      invitedByClerkId: found.batch.createdByClerkId,
      actorClerkId: redeemer.clerkId,
      terms: found.batch,
      startsAt: now,
      endsAt: new Date(now.getTime() + found.batch.accessDays * 86_400_000),
      reason: `Beta key redeemed from “${found.batch.name}”`,
      metadata: { source: "beta_key", batchId: found.batch.id, keyId: found.key.id },
    });
    if (!result.ok) return result;
    await tx.update(premiumBetaKeys).set({ redeemedAt: now, redeemedByClerkId: redeemer.clerkId, grantId: result.grant.id }).where(eq(premiumBetaKeys.id, found.key.id));
    return { ok: true, endsAt: result.grant.endsAt } as const;
  });
}
