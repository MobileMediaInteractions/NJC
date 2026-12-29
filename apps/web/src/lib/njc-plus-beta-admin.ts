import "server-only";

import { asc, desc, inArray } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { getDb } from "@harborline/backend/db";
import { premiumAuditLogs, premiumBetaKeyBatches, premiumBetaKeys, premiumBetaTesterGrants, premiumContent } from "@harborline/backend/schema";
import { getInvitedBetaTesterLimit } from "@/lib/njc-plus-beta";
import { betaKeyState, type BetaKeyState } from "@/lib/njc-plus-beta-keys";
import { countBetaPlaces } from "@/lib/njc-plus-beta-service";

export type BetaPerson = { id: string; name: string; email: string | null };
export type BetaTesterRow = {
  id: string; person: BetaPerson; status: "active" | "paused" | "ended"; ending: string | null; source: string;
  featureKeys: string[]; premiumContentIncluded: boolean; contentIds: string[]; showMemberBranding: boolean; startsAt: string; endsAt: string;
};
export type BetaKeyRow = { id: string; hint: string; state: BetaKeyState; restrictedTo: string | null; redeemedBy: BetaPerson | null; redeemedAt: string | null };
export type BetaBatchRow = {
  id: string; name: string; createdAt: string; createdBy: string; activatesAt: string; redeemBy: string; accessDays: number; premiumContentIncluded: boolean;
  titles: string[]; featureKeys: string[]; reason: string; counts: Record<BetaKeyState, number>; keys: BetaKeyRow[];
};
export type BetaOverview = {
  places: { used: number; limit: number };
  testers: BetaTesterRow[];
  batches: BetaBatchRow[];
  history: Array<{ id: string; action: string; actor: string; reason: string | null; at: string }>;
};

/** Names for account ids. An account deleted from Clerk still has history here. */
export async function loadPeople(ids: string[]) {
  const wanted = [...new Set(ids.filter(Boolean))];
  const people = new Map<string, BetaPerson>(wanted.map((id) => [id, { id, name: "Unknown account", email: null }]));
  try {
    const client = await clerkClient();
    for (let start = 0; start < wanted.length; start += 100) {
      const page = await client.users.getUserList({ userId: wanted.slice(start, start + 100), limit: 100 });
      for (const user of page.data) {
        const email = user.primaryEmailAddress?.emailAddress ?? null;
        people.set(user.id, { id: user.id, name: user.fullName ?? user.username ?? email ?? "Unnamed account", email });
      }
    }
  } catch (error) {
    console.error("Beta account names could not be loaded", { name: error instanceof Error ? error.name : "unknown" });
  }
  return people;
}

export async function loadBetaOverview(now = new Date()): Promise<BetaOverview> {
  const db = getDb();
  const [used, grants, batches, history] = await Promise.all([
    countBetaPlaces(db, now),
    db.select().from(premiumBetaTesterGrants).orderBy(desc(premiumBetaTesterGrants.createdAt)).limit(300),
    db.select().from(premiumBetaKeyBatches).orderBy(desc(premiumBetaKeyBatches.createdAt)).limit(100),
    db.select().from(premiumAuditLogs)
      .where(inArray(premiumAuditLogs.targetType, ["beta_key", "beta_key_batch", "beta_tester_grant"]))
      .orderBy(desc(premiumAuditLogs.createdAt)).limit(30),
  ]);
  const titleIds = [...new Set(batches.flatMap((batch) => batch.contentIds))];
  const [keys, titles] = await Promise.all([
    batches.length ? db.select().from(premiumBetaKeys).where(inArray(premiumBetaKeys.batchId, batches.map((batch) => batch.id))).orderBy(asc(premiumBetaKeys.createdAt), asc(premiumBetaKeys.id)) : [],
    titleIds.length ? db.select({ id: premiumContent.id, title: premiumContent.title }).from(premiumContent).where(inArray(premiumContent.id, titleIds)) : [],
  ]);
  const people = await loadPeople([
    ...grants.map((grant) => grant.userClerkId),
    ...batches.map((batch) => batch.createdByClerkId),
    ...keys.flatMap((key) => [key.redeemedByClerkId ?? "", key.restrictedClerkId ?? ""]),
    ...history.map((entry) => entry.actorClerkId),
  ]);
  const person = (id: string) => people.get(id) ?? { id, name: "Unknown account", email: null };
  const titleById = new Map(titles.map((row) => [row.id, row.title]));
  const batchByGrant = new Map(keys.filter((key) => key.grantId).map((key) => [key.grantId, batches.find((batch) => batch.id === key.batchId)?.name]));

  return {
    places: { used, limit: getInvitedBetaTesterLimit() },
    testers: grants.map((grant) => {
      const over = grant.endsAt <= now;
      const current = ["active", "paused"].includes(grant.status) && !over;
      return {
        id: grant.id,
        person: person(grant.userClerkId),
        status: current ? grant.status as "active" | "paused" : "ended",
        ending: current ? null : grant.status === "converted" ? "Became a member" : grant.status === "revoked" ? "Access withdrawn" : "Time ran out",
        source: batchByGrant.get(grant.id) ?? "Granted directly",
        featureKeys: grant.featureKeys,
        premiumContentIncluded: grant.premiumContentIncluded,
        contentIds: grant.contentIds,
        showMemberBranding: grant.showMemberBranding,
        startsAt: grant.startsAt.toISOString(),
        endsAt: grant.endsAt.toISOString(),
      };
    }),
    batches: batches.map((batch) => {
      const counts: Record<BetaKeyState, number> = { generated: 0, available: 0, redeemed: 0, expired: 0, revoked: 0 };
      const rows = keys.filter((key) => key.batchId === batch.id).map((key): BetaKeyRow => {
        const state = betaKeyState(key, batch, now);
        counts[state] += 1;
        return {
          id: key.id, hint: key.hint, state,
          restrictedTo: key.restrictedEmail ?? (key.restrictedClerkId ? person(key.restrictedClerkId).name : null),
          redeemedBy: key.redeemedByClerkId ? person(key.redeemedByClerkId) : null,
          redeemedAt: key.redeemedAt?.toISOString() ?? null,
        };
      });
      return {
        id: batch.id, name: batch.name, createdAt: batch.createdAt.toISOString(), createdBy: person(batch.createdByClerkId).name,
        activatesAt: batch.activatesAt.toISOString(), redeemBy: batch.redeemBy.toISOString(), accessDays: batch.accessDays,
        premiumContentIncluded: batch.premiumContentIncluded, titles: batch.contentIds.map((id) => titleById.get(id) ?? "Deleted title"),
        featureKeys: batch.featureKeys, reason: batch.reason, counts, keys: rows,
      };
    }),
    history: history.map((entry) => ({ id: entry.id, action: entry.action, actor: person(entry.actorClerkId).name, reason: entry.reason, at: entry.createdAt.toISOString() })),
  };
}
