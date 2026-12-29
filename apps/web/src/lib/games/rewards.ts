import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { playerAchievements, rewardLedger } from "@harborline/backend/schema";
import { payFor, type RewardEvent, type RewardSettings } from "@/lib/games/reward-rules";

export type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
/** One person's rewards change one at a time, so two requests cannot both spend the same balance. */
export const lockRewards = (tx: Transaction, userClerkId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`rewards:${userClerkId}`}))`);

export async function rewardBalances(db: Pick<Transaction, "select">, userClerkId: string) {
  const [row] = await db.select({
    xp: sql<number>`coalesce(sum(${rewardLedger.amount}) filter (where ${rewardLedger.balance} = 'xp'), 0)`,
    picas: sql<number>`coalesce(sum(${rewardLedger.amount}) filter (where ${rewardLedger.balance} = 'picas'), 0)`,
  }).from(rewardLedger).where(eq(rewardLedger.userClerkId, userClerkId));
  return { xp: Number(row?.xp ?? 0), picas: Number(row?.picas ?? 0) };
}
export type Earned = { event: RewardEvent; xp: number; picas: number };
/**
 * Adds an award once. The key names the thing that happened, never the request,
 * so a retry, a second tab or a second device cannot earn it again.
 */
export async function award(tx: Transaction, settings: RewardSettings, input: { userClerkId: string; event: RewardEvent; sourceId: string; day: string; dayStart: Date; reason: string }): Promise<Earned | null> {
  const rule = settings.rules[input.event];
  if (!settings.active || !rule.active) return null;
  const key = `earn:${input.event}:${input.sourceId}:${input.userClerkId}`;
  const [today] = await tx.select({
    times: sql<number>`count(distinct ${rewardLedger.sourceId}) filter (where ${rewardLedger.sourceType} = ${input.event})`,
    picas: sql<number>`coalesce(sum(${rewardLedger.amount}) filter (where ${rewardLedger.balance} = 'picas' and ${rewardLedger.kind} = 'earned'), 0)`,
  }).from(rewardLedger).where(and(eq(rewardLedger.userClerkId, input.userClerkId), gte(rewardLedger.createdAt, input.dayStart)));
  if (Number(today?.times ?? 0) >= rule.perDay) return null;
  const pay = payFor(settings, input.event, input.day), picas = Math.min(pay.picas, Math.max(0, settings.dailyPicas - Number(today?.picas ?? 0)));
  const rows = [{ balance: "xp", amount: pay.xp }, { balance: "picas", amount: picas }].filter((row) => row.amount > 0)
    .map((row) => ({ ...row, userClerkId: input.userClerkId, kind: "earned", reason: input.reason, sourceType: input.event, sourceId: input.sourceId, idempotencyKey: `${key}:${row.balance}`, createdByClerkId: "system" }));
  if (!rows.length) return null;
  const added = await tx.insert(rewardLedger).values(rows).onConflictDoNothing().returning({ balance: rewardLedger.balance, amount: rewardLedger.amount });
  if (!added.length) return null;
  const total = (balance: string) => added.filter((row) => row.balance === balance).reduce((sum, row) => sum + row.amount, 0);
  return { event: input.event, xp: total("xp"), picas: total("picas") };
}
export async function unlock(tx: Transaction, userClerkId: string, achievement: string, sourceId: string) {
  const [row] = await tx.insert(playerAchievements).values({ userClerkId, achievement, sourceId }).onConflictDoNothing().returning({ id: playerAchievements.id });
  return Boolean(row);
}
