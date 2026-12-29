import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, hasDatabase } from "@harborline/backend/db";
import {
  accessCreditLedger,
  premiumBetaTesterGrants,
  premiumContent,
  premiumEntitlements,
  premiumTiers,
} from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import {
  njcPlusAccessActionInput,
  type NjcPlusEntitlementActionInput,
} from "@/lib/njc-plus-access-input";
import { getInvitedBetaTesterLimit } from "@/lib/njc-plus-beta";
import type { BetaRedemptionProblem } from "@/lib/njc-plus-beta-keys";
import { changeBetaGrant, countBetaPlaces, grantInvitedBeta } from "@/lib/njc-plus-beta-service";
import { sumAccessCredits, writePremiumAudit } from "@/lib/njc-plus";
import { getStudioAccount } from "@/lib/studio-accounts";

const grantProblems: Partial<Record<BetaRedemptionProblem, { code: string; message: string }>> = {
  already_member: { code: "ineligible", message: "NJC+ members, trial users, and complimentary NJC+ users are not eligible for the separate invited beta entitlement" },
  already_testing: { code: "duplicate_beta", message: "This account already has active invited beta access" },
  paused: { code: "duplicate_beta", message: "This account has paused beta access. Resume it instead." },
  full: { code: "beta_capacity", message: "The invited beta tester capacity has been reached" },
};

function betaChangeResponse(result: Awaited<ReturnType<typeof changeBetaGrant>>) {
  return result.ok
    ? NextResponse.json({ data: result.grant, meta: { apiVersion: "1", entitlementType: "invited_beta_tester" } })
    : NextResponse.json({ error: { code: result.code, message: result.message } }, { status: result.code === "not_found" ? 404 : 409 });
}

export async function GET(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer || viewer.role !== "admin") return NextResponse.json({ error: { code: "forbidden", message: "Administrator access is required" } }, { status: 403 });
  if (!hasDatabase()) return NextResponse.json({ data: { entitlements: [], betaGrants: [], ledger: [], balance: 0, betaCapacity: { used: 0, limit: getInvitedBetaTesterLimit() } }, meta: { apiVersion: "1", database: false } });
  const userClerkId = new URL(request.url).searchParams.get("userClerkId")?.trim();
  const now = new Date();
  const betaCapacity = { used: await countBetaPlaces(getDb(), now), limit: getInvitedBetaTesterLimit() };
  if (!userClerkId) return NextResponse.json({ data: { entitlements: [], betaGrants: [], ledger: [], balance: null, betaCapacity }, meta: { apiVersion: "1" } });
  const [entitlements, betaGrants, ledger] = await Promise.all([
    getDb().select().from(premiumEntitlements).where(eq(premiumEntitlements.userClerkId, userClerkId)).orderBy(desc(premiumEntitlements.createdAt)).limit(100),
    getDb().select().from(premiumBetaTesterGrants).where(eq(premiumBetaTesterGrants.userClerkId, userClerkId)).orderBy(desc(premiumBetaTesterGrants.createdAt)).limit(100),
    getDb().select().from(accessCreditLedger).where(eq(accessCreditLedger.userClerkId, userClerkId)).orderBy(desc(accessCreditLedger.createdAt)).limit(500),
  ]);
  return NextResponse.json({ data: { entitlements, betaGrants, ledger, balance: sumAccessCredits(ledger), betaCapacity }, meta: { apiVersion: "1" } });
}

export async function POST(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer || viewer.role !== "admin") return NextResponse.json({ error: { code: "forbidden", message: "Administrator access is required" } }, { status: 403 });
  if (!hasDatabase()) return NextResponse.json({ error: { code: "service_not_configured", message: "Postgres is required" } }, { status: 503 });
  const parsed = njcPlusAccessActionInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid_request", message: "Check the access action and provide an audit reason", details: parsed.error.flatten() } }, { status: 400 });
  const value = parsed.data;
  if ("userClerkId" in value) {
    try {
      await getStudioAccount(value.userClerkId);
    } catch {
      return NextResponse.json({
        error: {
          code: "invalid_account",
          message: "The selected Clerk account no longer exists. Search for the account again.",
        },
      }, { status: 400 });
    }
  }
  if (value.action === "grant_invited_beta" || value.action === "update_invited_beta") {
    const startsAt = new Date(value.startsAt);
    const endsAt = new Date(value.endsAt);
    const maxEnd = new Date(startsAt);
    maxEnd.setUTCFullYear(maxEnd.getUTCFullYear() + 1);
    if (endsAt <= startsAt || endsAt > maxEnd || endsAt <= new Date()) {
      return NextResponse.json({ error: { code: "invalid_window", message: "Invited beta access must end after it starts, within one year, and in the future" } }, { status: 400 });
    }
    if (value.contentIds.length) {
      const existing = await getDb().select({ id: premiumContent.id }).from(premiumContent).where(inArray(premiumContent.id, value.contentIds));
      if (existing.length !== new Set(value.contentIds).size) {
        return NextResponse.json({ error: { code: "invalid_content", message: "One or more selected premium content records do not exist" } }, { status: 400 });
      }
    }
    const terms = {
      featureKeys: value.featureKeys,
      premiumContentIncluded: value.premiumContentIncluded,
      contentIds: value.contentIds,
      showMemberBranding: value.showMemberBranding,
    };
    if (value.action === "grant_invited_beta") {
      const result = await getDb().transaction((tx) => grantInvitedBeta(tx, {
        request, userClerkId: value.userClerkId, invitedByClerkId: viewer.id, actorClerkId: viewer.id, terms, startsAt, endsAt, reason: value.reason,
      }));
      if (!result.ok) return NextResponse.json({ error: grantProblems[result.problem] ?? grantProblems.full }, { status: 409 });
      return NextResponse.json({ data: result.grant, meta: { apiVersion: "1", entitlementType: "invited_beta_tester" } }, { status: 201 });
    }
    return betaChangeResponse(await changeBetaGrant({ request, grantId: value.grantId, actorClerkId: viewer.id, reason: value.reason, change: { kind: "update", terms, startsAt, endsAt } }));
  }
  if (value.action === "pause_invited_beta" || value.action === "resume_invited_beta" || value.action === "revoke_invited_beta") {
    const kind = value.action === "pause_invited_beta" ? "pause" as const : value.action === "resume_invited_beta" ? "resume" as const : "revoke" as const;
    return betaChangeResponse(await changeBetaGrant({ request, grantId: value.grantId, actorClerkId: viewer.id, reason: value.reason, change: { kind } }));
  }
  if (value.action === "grant_access") {
    if (value.scopeType === "product" && value.scopeId !== "njc_plus") {
      return NextResponse.json({ error: { code: "invalid_scope", message: "The NJC+ product scope must use njc_plus" } }, { status: 400 });
    }
    if (value.scopeType === "tier") {
      const [tier] = await getDb().select({ id: premiumTiers.id }).from(premiumTiers).where(eq(premiumTiers.id, value.scopeId)).limit(1);
      if (!tier) return NextResponse.json({ error: { code: "invalid_scope", message: "That NJC+ tier does not exist" } }, { status: 400 });
    }
    if (value.scopeType === "content") {
      const [content] = await getDb().select({ id: premiumContent.id }).from(premiumContent).where(eq(premiumContent.id, value.scopeId)).limit(1);
      if (!content) return NextResponse.json({ error: { code: "invalid_scope", message: "That NJC+ content record does not exist" } }, { status: 400 });
    }
    // The grant, the end of any beta place and the audit entry stand or fall together.
    const record = await getDb().transaction(async (tx) => {
      const [created] = await tx.insert(premiumEntitlements).values({
        userClerkId: value.userClerkId,
        scopeType: value.scopeType,
        scopeId: value.scopeId,
        sourceType: value.sourceType,
        startsAt: value.startsAt ? new Date(value.startsAt) : new Date(),
        endsAt: value.endsAt ? new Date(value.endsAt) : null,
        metadata: { reason: value.reason, grantedBy: viewer.id },
      }).returning();
      if (value.scopeType !== "content") {
        await tx.update(premiumBetaTesterGrants).set({
          status: "converted",
          revokedAt: new Date(),
          revokedByClerkId: viewer.id,
          updatedAt: new Date(),
          metadata: { convertedTo: value.sourceType, conversionReason: value.reason },
        }).where(and(
          eq(premiumBetaTesterGrants.userClerkId, value.userClerkId),
          inArray(premiumBetaTesterGrants.status, ["active", "paused"]),
        ));
      }
      await writePremiumAudit({ tx, request, actorClerkId: viewer.id, action: "access.granted", targetType: "entitlement", targetId: created!.id, reason: value.reason, metadata: { userClerkId: value.userClerkId, scopeType: value.scopeType, scopeId: value.scopeId } });
      return created!;
    });
    return NextResponse.json({ data: record, meta: { apiVersion: "1" } }, { status: 201 });
  }
  if (value.action === "credit_transaction") {
    const [record] = await getDb().insert(accessCreditLedger).values({
      userClerkId: value.userClerkId,
      amount: value.amount,
      transactionType: value.transactionType,
      reason: value.reason,
      idempotencyKey: value.idempotencyKey,
      expiresAt: value.expiresAt ? new Date(value.expiresAt) : null,
      createdByClerkId: viewer.id,
    }).onConflictDoNothing().returning();
    if (!record) return NextResponse.json({ error: { code: "already_recorded", message: "That credit transaction was already recorded" } }, { status: 409 });
    await writePremiumAudit({ request, actorClerkId: viewer.id, action: "credits.recorded", targetType: "credit_transaction", targetId: record.id, reason: value.reason, metadata: { userClerkId: value.userClerkId, amount: value.amount, type: value.transactionType } });
    return NextResponse.json({ data: record, meta: { apiVersion: "1" } }, { status: 201 });
  }
  if (value.action === "adjust_access") {
    const [record] = await getDb().update(premiumEntitlements).set({
      endsAt: value.endsAt ? new Date(value.endsAt) : null,
      updatedAt: new Date(),
    }).where(eq(premiumEntitlements.id, value.entitlementId)).returning();
    if (!record) return NextResponse.json({ error: { code: "not_found", message: "Entitlement not found" } }, { status: 404 });
    await writePremiumAudit({
      request,
      actorClerkId: viewer.id,
      action: "access.adjusted",
      targetType: "entitlement",
      targetId: record.id,
      reason: value.reason,
      metadata: { endsAt: value.endsAt },
    });
    return NextResponse.json({ data: record, meta: { apiVersion: "1" } });
  }
  if (!["revoke_access", "pause_access", "resume_access"].includes(value.action)) {
    return NextResponse.json({ error: { code: "invalid_action", message: "Unsupported entitlement action" } }, { status: 400 });
  }
  const entitlementValue = value as NjcPlusEntitlementActionInput;
  const now = new Date();
  const updates = entitlementValue.action === "revoke_access"
    ? { status: "revoked", revokedAt: now, updatedAt: now }
    : entitlementValue.action === "pause_access"
      ? { status: "paused", pausedAt: now, updatedAt: now }
      : { status: "active", pausedAt: null, updatedAt: now };
  const allowedFrom = entitlementValue.action === "resume_access" ? ["paused"] : entitlementValue.action === "pause_access" ? ["active"] : ["active", "paused"];
  const [record] = await getDb().update(premiumEntitlements).set(updates).where(and(eq(premiumEntitlements.id, entitlementValue.entitlementId), inArray(premiumEntitlements.status, allowedFrom))).returning();
  if (!record) return NextResponse.json({ error: { code: "not_changed", message: "That access record is not in a state that allows this change. Reload and check its status." } }, { status: 409 });
  await writePremiumAudit({ request, actorClerkId: viewer.id, action: `access.${entitlementValue.action.replace("_access", "")}`, targetType: "entitlement", targetId: record.id, reason: entitlementValue.reason });
  return NextResponse.json({ data: record, meta: { apiVersion: "1" } });
}
