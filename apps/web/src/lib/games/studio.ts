import "server-only";

import { randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@harborline/backend/db";
import { employeeAuditLogs, gameCounts, gameEditionRevisions, gameEditions, gamePlays, gameResultLinks, gameSettings, rewardCatalog, rewardLedger, rewardRedemptions, users } from "@harborline/backend/schema";
import { addDays, editionDay } from "@/games/calendar";
import { inkSets } from "@/games/inks";
import { makePuzzle, problems } from "@/games/puzzles";
import { difficulties, gameIds, type GameDifficulty, type GameId } from "@/games/registry";
import type { StaffRole } from "@/lib/types";
import { getEmployeeViewer, writeEmployeeAudit, type EmployeeViewer } from "@/lib/employee-auth";
import { isOpen, replenish, type EditionRow } from "@/lib/games/editions";
import { hashSecret } from "@/lib/games/plays";
import { rewardBalances } from "@/lib/games/rewards";
import { gameSettingsSchema, getGameSettings } from "@/lib/games/settings";
import { adjust, refund, WalletError } from "@/lib/games/wallet";

export const canRunGames = (role: StaffRole) => ["admin", "editor", "producer"].includes(role);
/** Rates, prices, balances and opening the games to readers. */
export const canRunEconomy = (role: StaffRole) => role === "admin";
export async function gamesViewer(): Promise<EmployeeViewer | null> { const viewer = await getEmployeeViewer(); return viewer && canRunGames(viewer.role) ? viewer : null; }
export class StudioGamesError extends Error { constructor(readonly code: string, message: string, readonly status = 409, readonly details?: string[]) { super(message); } }

const reason = z.string().trim().min(4, "Say why in a few words").max(300), puzzle = z.record(z.string(), z.unknown()).refine((value) => JSON.stringify(value).length < 40_000, "This puzzle is too large");
const slug = z.string().trim().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, "Use lowercase words joined by hyphens, starting with a letter").max(80), day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const studioGamesInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("replenish") }),
  z.object({ action: z.literal("regenerate"), id: z.uuid(), revision: z.number().int(), difficulty: z.enum(difficulties) }),
  z.object({ action: z.literal("save"), id: z.uuid(), revision: z.number().int(), difficulty: z.enum(difficulties), definition: puzzle, answer: puzzle, reason, title: z.string().trim().max(80).optional() }),
  z.object({ action: z.literal("create-special"), game: z.enum(gameIds), title: z.string().trim().min(3).max(80), slug, difficulty: z.enum(difficulties), definition: puzzle, answer: puzzle }),
  z.object({ action: z.literal("publish-special"), id: z.uuid() }),
  z.object({ action: z.literal("schedule"), id: z.uuid(), day }),
  z.object({ action: z.literal("withdraw"), id: z.uuid(), reason }),
  z.object({ action: z.literal("restore"), id: z.uuid() }),
  z.object({ action: z.literal("settings"), revision: z.number().int(), settings: gameSettingsSchema }),
  z.object({ action: z.literal("item"), id: z.uuid().optional(), name: z.string().trim().min(3).max(60), description: z.string().trim().min(5).max(200), kind: z.enum(["streak", "inks", "title"]), costPicas: z.number().int().min(1).max(100_000), value: z.string().trim().max(40), active: z.boolean(), perPerson: z.number().int().min(1).max(1000).nullable(), stock: z.number().int().min(0).max(1_000_000).nullable() }),
  z.object({ action: z.literal("adjust"), userClerkId: z.string().min(3).max(120), balance: z.enum(["xp", "picas"]), amount: z.number().int().min(-100_000).max(100_000).refine((value) => value !== 0), reason, key: z.string().min(16).max(64) }),
  z.object({ action: z.literal("refund"), purchaseId: z.uuid(), reason }),
  z.object({ action: z.literal("remove-result"), url: z.string().max(300) }),
]);
export type StudioGamesInput = z.infer<typeof studioGamesInput>;
const economy = new Set<StudioGamesInput["action"]>(["settings", "item", "adjust", "refund"]);

async function load(id: string) { const [row] = await getDb().select().from(gameEditions).where(eq(gameEditions.id, id)).limit(1); if (!row) throw new StudioGamesError("not_found", "That puzzle doesn’t exist.", 404); return row; }
/** Replaces a puzzle and keeps the old one. Anyone already playing finishes the version they started. */
async function replace(row: EditionRow, expected: number, next: { definition: Record<string, unknown>; answer: Record<string, unknown>; difficulty: GameDifficulty; origin: string; seed?: string; generatorVersion?: number; title?: string }, why: string, actor: string) {
  const wrong = problems(row.game as GameId, next.definition, next.answer);
  if (wrong.length) throw new StudioGamesError("not_valid", wrong[0], 422, wrong);
  await getDb().transaction(async (tx) => {
    const [saved] = await tx.update(gameEditions).set({ ...next, revision: row.revision + 1, note: why, updatedByClerkId: actor, updatedAt: new Date() }).where(and(eq(gameEditions.id, row.id), eq(gameEditions.revision, expected))).returning({ id: gameEditions.id });
    if (!saved) throw new StudioGamesError("changed", "Someone else changed this puzzle. Reload to see their version.");
    await tx.insert(gameEditionRevisions).values({ editionId: row.id, revision: row.revision, definition: row.definition, answer: row.answer, reason: why, actorClerkId: actor });
  });
}
export async function runStudioAction(request: Request, viewer: EmployeeViewer, input: StudioGamesInput) {
  if (economy.has(input.action) && !canRunEconomy(viewer.role)) throw new StudioGamesError("forbidden", "Only an administrator can change this.", 403);
  const audit = (action: string, type: string, id: string, metadata: Record<string, unknown> = {}) => writeEmployeeAudit(request, viewer, `games.${action}`, { type, id }, metadata), db = getDb(), today = editionDay();
  switch (input.action) {
    case "replenish": { const { settings } = await getGameSettings(), result = await replenish(settings.inventoryDays); await audit("replenished", "games", "calendar", result); return result; }
    case "regenerate": {
      const row = await load(input.id); if (isOpen(row, today) || row.status === "withdrawn") throw new StudioGamesError("open", "Players can already open this puzzle, so it can’t be regenerated. Edit it with a reason instead.");
      const seed = randomBytes(16).toString("hex"), made = makePuzzle(row.game as GameId, seed, input.difficulty);
      await replace(row, input.revision, { ...made, seed, difficulty: input.difficulty, origin: "generated" }, "Generated again", viewer.id); await audit("regenerated", "game_edition", row.id, { game: row.game, day: row.editionDate, difficulty: input.difficulty }); return {};
    }
    case "save": { const row = await load(input.id); await replace(row, input.revision, { definition: input.definition, answer: input.answer, difficulty: input.difficulty, origin: "edited", ...(row.slug && input.title ? { title: input.title } : {}) }, input.reason, viewer.id); await audit(isOpen(row, today) ? "corrected" : "edited", "game_edition", row.id, { game: row.game, day: row.editionDate, reason: input.reason }); return {}; }
    case "create-special": {
      const wrong = problems(input.game, input.definition, input.answer); if (wrong.length) throw new StudioGamesError("not_valid", wrong[0], 422, wrong);
      const [row] = await db.insert(gameEditions).values({ game: input.game, title: input.title, slug: input.slug, status: "draft", difficulty: input.difficulty, definition: input.definition, answer: input.answer, seed: `special:${input.slug}`, generatorVersion: 0, origin: "edited", updatedByClerkId: viewer.id }).onConflictDoNothing().returning({ id: gameEditions.id });
      if (!row) throw new StudioGamesError("slug_taken", "Another special already uses that address."); await audit("special_created", "game_edition", row.id, { game: input.game, slug: input.slug }); return { id: row.id };
    }
    case "publish-special": { const [row] = await db.update(gameEditions).set({ status: "published", updatedByClerkId: viewer.id, updatedAt: new Date() }).where(and(eq(gameEditions.id, input.id), eq(gameEditions.status, "draft"), isNotNull(gameEditions.slug))).returning({ id: gameEditions.id }); if (!row) throw new StudioGamesError("not_draft", "Only a draft special can be published."); await audit("special_published", "game_edition", input.id); return {}; }
    case "schedule": {
      // Two puzzles trade days. Numbers stay with their dates, so no shared address changes meaning.
      const row = await load(input.id); if (!row.editionDate || isOpen(row, today) || input.day <= today) throw new StudioGamesError("open", "Only puzzles that haven’t opened yet can change days.");
      const [other] = await db.select().from(gameEditions).where(and(eq(gameEditions.game, row.game), eq(gameEditions.editionDate, input.day))).limit(1);
      if (!other) throw new StudioGamesError("empty", "There’s no puzzle on that day yet. Fill the calendar first."); if (other.id === row.id) return {};
      await db.transaction(async (tx) => { for (const [to, from] of [[row, other], [other, row]]) { const [saved] = await tx.update(gameEditions).set({ definition: from.definition, answer: from.answer, difficulty: from.difficulty, seed: from.seed, generatorVersion: from.generatorVersion, origin: from.origin, revision: to.revision + 1, updatedByClerkId: viewer.id, updatedAt: new Date() }).where(and(eq(gameEditions.id, to.id), eq(gameEditions.revision, to.revision))).returning({ id: gameEditions.id }); if (!saved) throw new StudioGamesError("changed", "Someone else changed one of these puzzles. Reload and try again."); await tx.insert(gameEditionRevisions).values({ editionId: to.id, revision: to.revision, definition: to.definition, answer: to.answer, reason: `Traded days with ${from.editionDate}`, actorClerkId: viewer.id }); } });
      await audit("traded_days", "game_edition", row.id, { from: row.editionDate, to: input.day }); return {};
    }
    case "withdraw": { const [row] = await db.update(gameEditions).set({ status: "withdrawn", withdrawnReason: input.reason, updatedByClerkId: viewer.id, updatedAt: new Date() }).where(eq(gameEditions.id, input.id)).returning({ id: gameEditions.id }); if (!row) throw new StudioGamesError("not_found", "That puzzle doesn’t exist.", 404); await audit("withdrawn", "game_edition", input.id, { reason: input.reason }); return {}; }
    case "restore": { const row = await load(input.id); if (row.status !== "withdrawn") throw new StudioGamesError("not_withdrawn", "This puzzle isn’t withdrawn."); await db.update(gameEditions).set({ status: row.editionDate ? "scheduled" : "draft", withdrawnReason: null, updatedByClerkId: viewer.id, updatedAt: new Date() }).where(eq(gameEditions.id, input.id)); await audit("restored", "game_edition", input.id); return {}; }
    case "settings": {
      const values = { config: input.settings as unknown as Record<string, unknown>, revision: input.revision + 1, updatedByClerkId: viewer.id, updatedAt: new Date() };
      const saved = input.revision === 0 ? await db.insert(gameSettings).values({ id: "games", ...values }).onConflictDoNothing().returning({ id: gameSettings.id }) : await db.update(gameSettings).set(values).where(and(eq(gameSettings.id, "games"), eq(gameSettings.revision, input.revision))).returning({ id: gameSettings.id });
      if (!saved.length) throw new StudioGamesError("changed", "Someone else changed the settings. Reload to see their version."); await audit("settings_changed", "game_settings", "games", { settings: input.settings }); return { revision: values.revision };
    }
    case "item": {
      if (input.kind === "inks" && !Object.hasOwn(inkSets, input.value)) throw new StudioGamesError("not_valid", "Choose an ink set.", 422); if (input.kind === "title" && !input.value) throw new StudioGamesError("not_valid", "Write the title people will wear.", 422);
      const values = { name: input.name, description: input.description, kind: input.kind, costPicas: input.costPicas, grant: input.kind === "inks" ? { set: input.value } : input.kind === "title" ? { title: input.value } : {}, active: input.active, perPerson: input.perPerson, stock: input.stock, updatedByClerkId: viewer.id, updatedAt: new Date() };
      const [row] = input.id ? await db.update(rewardCatalog).set(values).where(eq(rewardCatalog.id, input.id)).returning({ id: rewardCatalog.id }) : await db.insert(rewardCatalog).values(values).returning({ id: rewardCatalog.id });
      if (!row) throw new StudioGamesError("not_found", "That item doesn’t exist.", 404); await audit(input.id ? "item_changed" : "item_added", "reward_item", row.id, values); return { id: row.id };
    }
    case "adjust": { const [known] = await db.select({ id: users.clerkId }).from(users).where(eq(users.clerkId, input.userClerkId)).limit(1), [seen] = known ? [known] : await db.select({ id: rewardLedger.userClerkId }).from(rewardLedger).where(eq(rewardLedger.userClerkId, input.userClerkId)).limit(1); if (!seen) throw new StudioGamesError("not_found", "No player has that account.", 404); const result = await adjust({ ...input, actorClerkId: viewer.id }); if (!result.repeated) await audit("balance_adjusted", "account", input.userClerkId, { balance: input.balance, amount: input.amount, reason: input.reason }); return result; }
    case "refund": { const result = await refund(input.purchaseId, viewer.id, input.reason); if (result.refunded) await audit("refunded", "reward_purchase", input.purchaseId, { reason: input.reason }); return result; }
    case "remove-result": { const token = /\/games\/r\/([\w-]{24})/.exec(input.url)?.[1]; if (!token) throw new StudioGamesError("not_valid", "Paste the address of a result page.", 422); const rows = await db.update(gameResultLinks).set({ revokedAt: new Date() }).where(and(eq(gameResultLinks.tokenHash, hashSecret(token)), isNull(gameResultLinks.revokedAt))).returning({ id: gameResultLinks.id }); if (!rows.length) throw new StudioGamesError("not_found", "No live result page has that address.", 404); await audit("result_removed", "game_result", rows[0].id); return {}; }
  }
}
export { WalletError };

export type CalendarCell = { id: string; game: GameId; number: number | null; date: string; difficulty: GameDifficulty; status: string; origin: string; revision: number; open: boolean; starts: number; health: string[] };
/** Every day in view, each puzzle checked again as it is read, so a bad edit shows up here first. */
export async function calendar(back = 7, ahead = 60): Promise<{ today: string; cells: CalendarCell[]; ready: number; target: number }> {
  const today = editionDay(), { settings } = await getGameSettings();
  const rows = await getDb().select({ row: gameEditions, starts: sql<number>`(select count(*) from ${gamePlays} where ${gamePlays.editionId} = ${gameEditions.id})` }).from(gameEditions).where(and(gte(gameEditions.editionDate, addDays(today, -back)), lte(gameEditions.editionDate, addDays(today, ahead)))).orderBy(asc(gameEditions.editionDate));
  const cells = rows.map(({ row, starts }) => ({ id: row.id, game: row.game as GameId, number: row.number, date: row.editionDate!, difficulty: row.difficulty as GameDifficulty, status: row.status, origin: row.origin, revision: row.revision, open: isOpen(row, today), starts: Number(starts), health: row.status === "withdrawn" ? [] : problems(row.game as GameId, row.definition, row.answer) }));
  let ready = 0; while (ready < 90 && gameIds.every((game) => cells.some((cell) => cell.game === game && cell.date === addDays(today, ready) && !cell.health.length))) ready += 1;
  return { today, cells, ready, target: settings.inventoryDays };
}
export const specialsList = () => getDb().select({ id: gameEditions.id, game: gameEditions.game, title: gameEditions.title, slug: gameEditions.slug, status: gameEditions.status }).from(gameEditions).where(isNotNull(gameEditions.slug)).orderBy(desc(gameEditions.updatedAt));
export async function editionForStudio(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await getDb().select().from(gameEditions).where(eq(gameEditions.id, id)).limit(1); if (!row) return null;
  const [revisions, [plays]] = await Promise.all([getDb().select({ revision: gameEditionRevisions.revision, reason: gameEditionRevisions.reason, createdAt: gameEditionRevisions.createdAt, definition: gameEditionRevisions.definition, answer: gameEditionRevisions.answer }).from(gameEditionRevisions).where(eq(gameEditionRevisions.editionId, id)).orderBy(desc(gameEditionRevisions.revision)).limit(30), getDb().select({ value: count() }).from(gamePlays).where(eq(gamePlays.editionId, id))]);
  return { row, open: isOpen(row), revisions, plays: plays.value };
}
export async function report(days = 14) {
  const today = editionDay(), from = addDays(today, 1 - days), db = getDb();
  const [daily, counts, returns, [pages], [reward]] = await Promise.all([
    db.select({ game: gameEditions.game, date: gameEditions.editionDate, starts: count(), solved: sql<number>`count(*) filter (where ${gamePlays.status} = 'solved')`, missed: sql<number>`count(*) filter (where ${gamePlays.status} = 'missed')`, hinted: sql<number>`count(*) filter (where ${gamePlays.hints} > 0 and ${gamePlays.status} = 'solved')`, over: sql<number | null>`percentile_cont(0.5) within group (order by (${gamePlays.score}->>'moves')::int - (${gamePlays.score}->>'par')::int) filter (where ${gamePlays.status} = 'solved' and ${gamePlays.score} ? 'par')` }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(gte(gameEditions.editionDate, from)).groupBy(gameEditions.game, gameEditions.editionDate).orderBy(desc(gameEditions.editionDate)),
    db.select({ game: gameCounts.game, event: gameCounts.event, total: sql<number>`sum(${gameCounts.total})` }).from(gameCounts).where(gte(gameCounts.day, from)).groupBy(gameCounts.game, gameCounts.event),
    // One person is one account or one browser. Someone who uses two browsers signed out counts twice.
    db.execute<{ day: string; players: string; back: string }>(sql`with played as (select distinct coalesce(p.user_clerk_id, p.player_key_hash) as who, (p.started_at at time zone 'America/New_York')::date as day from game_plays p where p.started_at > now() - (${days + 2} * interval '1 day')) select a.day::text as day, count(*)::text as players, count(b.who)::text as back from played a left join played b on b.who = a.who and b.day = a.day + 1 where a.day >= ${from}::date group by a.day order by a.day desc`),
    db.select({ live: count() }).from(gameResultLinks).where(and(isNull(gameResultLinks.revokedAt), gte(gameResultLinks.expiresAt, new Date()))),
    db.select({ earned: sql<number>`coalesce(sum(${rewardLedger.amount}) filter (where ${rewardLedger.balance} = 'picas' and ${rewardLedger.amount} > 0), 0)`, spent: sql<number>`coalesce(-sum(${rewardLedger.amount}) filter (where ${rewardLedger.balance} = 'picas' and ${rewardLedger.amount} < 0), 0)`, holders: sql<number>`count(distinct ${rewardLedger.userClerkId})` }).from(rewardLedger),
  ]);
  return { today, from, daily: daily.map((row) => ({ ...row, solved: Number(row.solved), missed: Number(row.missed), hinted: Number(row.hinted), over: row.over === null ? null : Number(row.over) })), counts: counts.map((row) => ({ ...row, total: Number(row.total) })), returns: [...(returns.rows ?? [])].map((row) => ({ day: row.day, players: Number(row.players), back: Number(row.back) })), resultPages: pages.live, picas: { earned: Number(reward.earned), spent: Number(reward.spent), holders: Number(reward.holders) } };
}
export async function findPlayers(search: string) {
  const text = search.trim(); if (text.length < 3) return [];
  const pattern = `%${text.replace(/[%_\\]/g, "\\$&")}%`, db = getDb();
  const people = await db.select({ id: users.clerkId, name: users.displayName, email: users.email }).from(users).where(or(sql`${users.email} ilike ${pattern}`, sql`${users.displayName} ilike ${pattern}`, eq(users.clerkId, text))).limit(8);
  const [direct] = people.length ? [] : await db.select({ id: rewardLedger.userClerkId }).from(rewardLedger).where(eq(rewardLedger.userClerkId, text)).limit(1);
  return Promise.all([...people, ...(direct ? [{ id: direct.id, name: "Reader account", email: "" }] : [])].map(async (person) => {
    const [balances, entries, purchases, [plays]] = await Promise.all([rewardBalances(db, person.id!), db.select().from(rewardLedger).where(eq(rewardLedger.userClerkId, person.id!)).orderBy(desc(rewardLedger.createdAt)).limit(20), db.select().from(rewardRedemptions).where(eq(rewardRedemptions.userClerkId, person.id!)).orderBy(desc(rewardRedemptions.createdAt)).limit(20), db.select({ value: count() }).from(gamePlays).where(eq(gamePlays.userClerkId, person.id!))]);
    return { id: person.id!, name: person.name, email: person.email, ...balances, plays: plays.value, entries: entries.map((row) => ({ id: row.id, balance: row.balance, amount: row.amount, reason: row.reason, kind: row.kind, at: row.createdAt.toISOString() })), purchases: purchases.map((row) => ({ id: row.id, name: String(row.receipt.name), cost: Number(row.receipt.cost), status: row.status, used: Boolean(row.usedAt), at: row.createdAt.toISOString() })) };
  }));
}
export const catalogForStudio = () => getDb().select({ item: rewardCatalog, bought: sql<number>`(select count(*) from ${rewardRedemptions} where ${rewardRedemptions.catalogId} = ${rewardCatalog.id} and ${rewardRedemptions.status} = 'completed')` }).from(rewardCatalog).orderBy(asc(rewardCatalog.costPicas));
export const recentChanges = () => getDb().select({ id: employeeAuditLogs.id, action: employeeAuditLogs.action, actor: users.displayName, at: employeeAuditLogs.createdAt, metadata: employeeAuditLogs.metadata }).from(employeeAuditLogs).leftJoin(users, eq(users.clerkId, employeeAuditLogs.actorClerkId)).where(sql`${employeeAuditLogs.action} like 'games.%'`).orderBy(desc(employeeAuditLogs.createdAt)).limit(12);
export const earnedBadges = () => getDb().execute<{ achievement: string; people: string }>(sql`select achievement, count(*)::text as people from player_achievements group by achievement`).then((result) => new Map(result.rows.map((row) => [row.achievement, Number(row.people)])));
