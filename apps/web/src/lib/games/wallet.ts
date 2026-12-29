import "server-only";

import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { getDb } from "@harborline/backend/db";
import { accessCreditLedger, gameEditions, gamePlays, playerAchievements, rewardCatalog, rewardLedger, rewardRedemptions } from "@harborline/backend/schema";
import { addDays, editionDay, isDay } from "@/games/calendar";
import { inkSet, type InkSetId } from "@/games/inks";
import type { GameId } from "@/games/registry";
import { excusedDays } from "@/lib/games/editions";
import { lockRewards, rewardBalances, type Transaction } from "@/lib/games/rewards";
import { getGameSettings } from "@/lib/games/settings";

export class WalletError extends Error { constructor(readonly code: string, message: string, readonly status = 409) { super(message); } }
export const catalogKinds = { streak: "Streak patch", inks: "Ink set", title: "Title" } as const;
export type CatalogKind = keyof typeof catalogKinds;
export const isCatalogKind = (value: string): value is CatalogKind => Object.hasOwn(catalogKinds, value);
type Item = typeof rewardCatalog.$inferSelect;
export const onSale = (item: Item, now = new Date()) => item.active && (!item.startsAt || item.startsAt <= now) && (!item.endsAt || item.endsAt > now);

const reply = (tx: Pick<Transaction, "select">, key: string) => tx.select().from(rewardRedemptions).where(eq(rewardRedemptions.idempotencyKey, key)).limit(1).then((rows) => rows[0] ?? null);
/** Spends Picas once. Repeating the same key returns the first purchase instead of making another. */
export async function redeem(userClerkId: string, catalogId: string, expectedCost: number, key: string, now = new Date()) {
  const id = `redeem:${userClerkId}:${key}`;
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, userClerkId);
    const before = await reply(tx, id); if (before) return { redemption: before, repeated: true };
    // Locking the item keeps limited stock honest when different people buy at once.
    const [item] = await tx.select().from(rewardCatalog).where(eq(rewardCatalog.id, catalogId)).for("update").limit(1);
    if (!item || !onSale(item, now) || !isCatalogKind(item.kind)) throw new WalletError("unavailable", "That item isn’t available any more.");
    if (item.costPicas !== expectedCost) throw new WalletError("price_changed", `The price is now ${item.costPicas} Picas. Check it and try again.`);
    const [counts] = await tx.select({ mine: sql<number>`count(*) filter (where ${rewardRedemptions.userClerkId} = ${userClerkId})`, all: sql<number>`count(*)` }).from(rewardRedemptions).where(and(eq(rewardRedemptions.catalogId, item.id), eq(rewardRedemptions.status, "completed")));
    if (item.perPerson !== null && Number(counts.mine) >= item.perPerson) throw new WalletError("limit", item.perPerson === 1 ? "You already have this." : "You’ve reached the limit for this item.");
    if (item.stock !== null && Number(counts.all) >= item.stock) throw new WalletError("sold_out", "There are none left.");
    const { picas } = await rewardBalances(tx, userClerkId);
    if (picas < item.costPicas) throw new WalletError("short", `You need ${item.costPicas - picas} more Picas.`);
    const [entry] = await tx.insert(rewardLedger).values({ userClerkId, balance: "picas", amount: -item.costPicas, kind: "spent", reason: item.name, sourceType: "catalog", sourceId: item.id, idempotencyKey: id, createdByClerkId: userClerkId }).returning();
    const [redemption] = await tx.insert(rewardRedemptions).values({ userClerkId, catalogId: item.id, ledgerId: entry.id, receipt: { name: item.name, kind: item.kind, cost: item.costPicas, grant: item.grant }, idempotencyKey: id }).returning();
    return { redemption, repeated: false };
  });
}
/** Gives the Picas back once. Used only by staff, and only for something not already used. */
export async function refund(redemptionId: string, actorClerkId: string, reason: string) {
  const [found] = await getDb().select().from(rewardRedemptions).where(eq(rewardRedemptions.id, redemptionId)).limit(1);
  if (!found) throw new WalletError("not_found", "That purchase doesn’t exist.", 404);
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, found.userClerkId);
    const [current] = await tx.select().from(rewardRedemptions).where(eq(rewardRedemptions.id, redemptionId)).for("update").limit(1);
    if (current.status === "refunded") return { refunded: false };
    if (current.usedAt && current.receipt.kind === "streak") throw new WalletError("used", "This streak patch has been used, so it can’t be refunded.");
    const [spent] = await tx.select().from(rewardLedger).where(eq(rewardLedger.id, current.ledgerId)).limit(1);
    await tx.insert(rewardLedger).values({ userClerkId: current.userClerkId, balance: "picas", amount: -spent.amount, kind: "refund", reason, sourceType: "redemption", sourceId: current.id, reversalOfId: spent.id, idempotencyKey: `refund:${current.id}`, createdByClerkId: actorClerkId });
    await tx.update(rewardRedemptions).set({ status: "refunded", usedFor: null }).where(eq(rewardRedemptions.id, current.id));
    return { refunded: true };
  });
}
export async function adjust(input: { userClerkId: string; balance: "xp" | "picas"; amount: number; reason: string; actorClerkId: string; key: string }) {
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, input.userClerkId);
    const id = `adjust:${input.key}`, [before] = await tx.select({ id: rewardLedger.id }).from(rewardLedger).where(eq(rewardLedger.idempotencyKey, id)).limit(1);
    if (before) return { repeated: true };
    const balances = await rewardBalances(tx, input.userClerkId);
    if (balances[input.balance] + input.amount < 0) throw new WalletError("negative", "That would leave a balance below zero.");
    await tx.insert(rewardLedger).values({ userClerkId: input.userClerkId, balance: input.balance, amount: input.amount, kind: input.balance === "xp" && input.amount < 0 ? "reversal" : "adjustment", reason: input.reason, sourceType: "staff", idempotencyKey: id, createdByClerkId: input.actorClerkId });
    return { repeated: false };
  });
}
/** One way only: Picas become NJC+ Access Credits, in the credits' own ledger, both sides or neither. */
export async function convert(userClerkId: string, credits: number, expectedRate: number, key: string, now = new Date()) {
  const { settings: { rewards: { conversion } } } = await getGameSettings();
  if (!conversion.active) throw new WalletError("off", "Picas can’t be turned into Access Credits right now.");
  if (conversion.picasPerCredit !== expectedRate) throw new WalletError("rate_changed", "The rate just changed. Check it and try again.");
  if (credits < conversion.minimumCredits) throw new WalletError("minimum", `The least you can convert is ${conversion.minimumCredits}.`);
  const id = `convert:${userClerkId}:${key}`, cost = credits * conversion.picasPerCredit;
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, userClerkId);
    const [before] = await tx.select({ id: accessCreditLedger.id }).from(accessCreditLedger).where(eq(accessCreditLedger.idempotencyKey, id)).limit(1);
    if (before) return { credits, cost, repeated: true };
    const since = (days: number) => tx.select({ value: sql<number>`coalesce(sum(${accessCreditLedger.amount}), 0)` }).from(accessCreditLedger).where(and(eq(accessCreditLedger.userClerkId, userClerkId), eq(accessCreditLedger.transactionType, "picas_conversion"), gte(accessCreditLedger.createdAt, new Date(now.getTime() - days * 86_400_000)))).then((rows) => Number(rows[0].value));
    if (await since(1) + credits > conversion.dailyCredits) throw new WalletError("daily", `The limit is ${conversion.dailyCredits} a day.`);
    if (await since(30) + credits > conversion.monthlyCredits) throw new WalletError("monthly", `The limit is ${conversion.monthlyCredits} every 30 days.`);
    if ((await rewardBalances(tx, userClerkId)).picas < cost) throw new WalletError("short", "You don’t have enough Picas.");
    const [spent] = await tx.insert(rewardLedger).values({ userClerkId, balance: "picas", amount: -cost, kind: "converted", reason: `Turned into ${credits} NJC+ Access ${credits === 1 ? "Credit" : "Credits"}`, sourceType: "conversion", idempotencyKey: id, createdByClerkId: userClerkId }).returning();
    await tx.insert(accessCreditLedger).values({ userClerkId, amount: credits, transactionType: "picas_conversion", reason: `Converted from ${cost} Picas`, sourceType: "reward_ledger", sourceId: spent.id, idempotencyKey: id, createdByClerkId: userClerkId });
    return { credits, cost, repeated: false };
  });
}
const owned = (userClerkId: string, db: Pick<Transaction, "select"> = getDb()) => db.select().from(rewardRedemptions).where(and(eq(rewardRedemptions.userClerkId, userClerkId), eq(rewardRedemptions.status, "completed"))).orderBy(desc(rewardRedemptions.createdAt));
export const patchedDays = async (userClerkId: string, game: GameId) => new Set((await owned(userClerkId)).flatMap((row) => (row.receipt.kind === "streak" && row.usedFor?.startsWith(`${game}:`) ? [row.usedFor.split(":")[1]] : [])));
export async function wornInkSet(userClerkId: string): Promise<InkSetId> { const worn = (await owned(userClerkId)).find((row) => row.receipt.kind === "inks" && row.usedFor === "worn"); return inkSet((worn?.receipt.grant as { set?: string } | undefined)?.set); }

/** Puts on an ink set or title, or mends the most recent missed day of a streak. */
export async function applyItem(userClerkId: string, redemptionId: string, choice: { game?: GameId; off?: boolean }, now = new Date()) {
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, userClerkId);
    const mine = await owned(userClerkId, tx), item = mine.find((row) => row.id === redemptionId);
    if (!item) throw new WalletError("not_found", "You don’t have that item.", 404);
    if (item.receipt.kind === "streak") {
      if (item.usedAt) throw new WalletError("used", "This patch has already been used.");
      if (!choice.game) throw new WalletError("choose", "Choose which game to mend.", 400);
      const day = await missedDay(tx, userClerkId, choice.game, now);
      if (!day) throw new WalletError("nothing", "There’s no single missed day to mend in that streak.");
      await tx.update(rewardRedemptions).set({ usedAt: now, usedFor: `${choice.game}:${day}` }).where(and(eq(rewardRedemptions.id, item.id), isNull(rewardRedemptions.usedAt)));
      return { day };
    }
    await tx.update(rewardRedemptions).set({ usedFor: null }).where(and(eq(rewardRedemptions.userClerkId, userClerkId), eq(rewardRedemptions.usedFor, "worn"), sql`${rewardRedemptions.receipt}->>'kind' = ${String(item.receipt.kind)}`));
    if (!choice.off) await tx.update(rewardRedemptions).set({ usedFor: "worn", usedAt: item.usedAt ?? now }).where(eq(rewardRedemptions.id, item.id));
    return {};
  });
}
/** A patch joins two runs. It needs the day before the gap to have been played, within the last week. */
async function missedDay(tx: Transaction, userClerkId: string, game: GameId, now: Date): Promise<string | null> {
  const rows = await tx.select({ day: gameEditions.editionDate }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(eq(gamePlays.userClerkId, userClerkId), eq(gamePlays.status, "solved"), eq(gamePlays.onDay, true), eq(gameEditions.game, game)));
  const have = new Set([...rows.flatMap((row) => (row.day ? [row.day] : [])), ...await patchedDays(userClerkId, game), ...await excusedDays(game)]), today = editionDay(now);
  for (let back = 1; back <= 7; back += 1) { const day = addDays(today, -back); if (!have.has(day)) return isDay(day) && have.has(addDays(day, -1)) ? day : null; }
  return null;
}
export async function wallet(userClerkId: string, now = new Date()) {
  const db = getDb();
  const [balances, entries, items, mine, badges] = await Promise.all([rewardBalances(db, userClerkId), db.select({ id: rewardLedger.id, balance: rewardLedger.balance, amount: rewardLedger.amount, kind: rewardLedger.kind, reason: rewardLedger.reason, createdAt: rewardLedger.createdAt }).from(rewardLedger).where(eq(rewardLedger.userClerkId, userClerkId)).orderBy(desc(rewardLedger.createdAt)).limit(60), db.select().from(rewardCatalog).orderBy(rewardCatalog.costPicas), owned(userClerkId), db.select().from(playerAchievements).where(eq(playerAchievements.userClerkId, userClerkId))]);
  return { ...balances, entries, catalog: items.filter((item) => onSale(item, now) && isCatalogKind(item.kind)), owned: mine, achievements: badges };
}
