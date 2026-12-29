import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@harborline/backend/db";
import { gameEditions, gamePlays, gameResultLinks } from "@harborline/backend/schema";
import { conflicts, judge, type AlibiAnswer, type AlibiCase } from "@/games/alibi/engine";
import { addDays, editionDay } from "@/games/calendar";
import { replayMisprint, strokes, type MisprintPuzzle } from "@/games/misprint/engine";
import { isPrinted, replay, type OverprintPuzzle } from "@/games/overprint/engine";
import { solveOverprint } from "@/games/overprint/solve";
import { perfect, streak, type GameScore } from "@/games/score";
import type { GameId } from "@/games/registry";
import { editionAtRevision, excusedDays, isOpen, type EditionRow } from "@/lib/games/editions";
import { award, lockRewards, unlock, type Earned, type Transaction } from "@/lib/games/rewards";
import { getGameSettings } from "@/lib/games/settings";
import { patchedDays } from "@/lib/games/wallet";

export const PLAYER_COOKIE = "njc_player";
export const newPlayerKey = () => randomBytes(24).toString("base64url");
export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");
export type Player = { userClerkId: string | null; keyHash: string | null };
export type PlayRow = typeof gamePlays.$inferSelect;

const overprintMoves = z.array(z.object({ plate: z.number().int().min(0).max(2), kind: z.enum(["up", "down", "left", "right", "turn", "back"]) })).max(400);
const misprintMoves = z.array(z.object({ column: z.number().int().min(0).max(4), a: z.number().int().min(0).max(3), b: z.number().int().min(0).max(3) })).max(60);
const ids = z.array(z.string().regex(/^[es]\d{1,2}$/)).max(20);
export const playInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("save"), progress: z.record(z.string(), z.unknown()).refine((value) => JSON.stringify(value).length < 12_000) }),
  z.object({ action: z.literal("hint"), moves: z.unknown().optional() }),
  z.object({ action: z.literal("finish"), moves: z.unknown().optional(), statement: z.string().max(8).optional(), exhibits: ids.optional(), examined: ids.optional() }),
  z.object({ action: z.literal("reveal"), moves: z.unknown().optional(), examined: ids.optional() }),
]);
export type PlayInput = z.infer<typeof playInput>;
export class PlayError extends Error { constructor(readonly code: string, message: string, readonly status = 409) { super(message); } }

/** This person's play of an edition. A signed-in play wins over whatever the browser holds. */
export async function findPlay(editionId: string, player: Player, db: Pick<Transaction, "select"> = getDb()): Promise<PlayRow | null> {
  if (player.userClerkId) { const [mine] = await db.select().from(gamePlays).where(and(eq(gamePlays.editionId, editionId), eq(gamePlays.userClerkId, player.userClerkId))).limit(1); if (mine) return mine; }
  if (!player.keyHash) return null;
  const [here] = await db.select().from(gamePlays).where(and(eq(gamePlays.editionId, editionId), eq(gamePlays.playerKeyHash, player.keyHash), player.userClerkId ? or(isNull(gamePlays.userClerkId), eq(gamePlays.userClerkId, player.userClerkId)) : isNull(gamePlays.userClerkId))).limit(1);
  return here ?? null;
}
async function startPlay(edition: EditionRow, player: Player): Promise<PlayRow> {
  const existing = await findPlay(edition.id, player);
  if (existing) return existing;
  if (!player.userClerkId && !player.keyHash) throw new PlayError("no_player", "This browser is blocking the cookie that keeps your place.", 400);
  const [created] = await getDb().insert(gamePlays).values({ editionId: edition.id, editionRevision: edition.revision, userClerkId: player.userClerkId, playerKeyHash: player.userClerkId ? null : player.keyHash }).onConflictDoNothing().returning();
  const play = created ?? await findPlay(edition.id, player);
  if (!play) throw new PlayError("no_player", "This puzzle belongs to another account on this browser. Sign in to that account, or sign out to play as a guest.");
  return play;
}
export type Finish = { score: GameScore; answer: Record<string, unknown> | null; earned: Earned[]; streak: { current: number; best: number } | null };
export type PlayResult = { play: { status: string; hints: number; attempts: number; progress: Record<string, unknown>; score: GameScore | null }; verdict?: { statement: boolean; evidence: boolean; extra: boolean; left: number }; hint?: Record<string, unknown>; finish?: Finish };
const view = (play: PlayRow): PlayResult["play"] => ({ status: play.status, hints: play.hints, attempts: play.attempts, progress: play.progress, score: play.score as GameScore | null });

/** Shown only to somebody who has finished. */
export function revealed(game: GameId, puzzle: Pick<EditionRow, "definition" | "answer">): Record<string, unknown> | null {
  if (game === "overprint") { const best = solveOverprint(puzzle.definition as unknown as OverprintPuzzle).best; return best && { placements: best.placements, path: best.path }; }
  if (game === "misprint") return { words: puzzle.answer.words };
  const answer = puzzle.answer as unknown as AlibiAnswer, definition = puzzle.definition as unknown as AlibiCase, statement = definition.statements.find((item) => item.id === answer.statement)!;
  return { ...answer, reasons: conflicts(definition.map, statement, definition.exhibits) };
}
export const ALIBI_TRIES = 3;

export async function act(game: GameId, edition: EditionRow, player: Player, input: PlayInput, now = new Date()): Promise<PlayResult> {
  if (!isOpen(edition, editionDay(now))) throw new PlayError("closed", edition.status === "withdrawn" ? "This puzzle was withdrawn." : "This puzzle isn’t open yet.", 410);
  const play = await startPlay(edition, player), puzzle = await editionAtRevision(edition, play.editionRevision);
  if (play.status !== "playing") return { play: view(play), finish: { score: play.score as GameScore, answer: revealed(game, puzzle), earned: [], streak: null } };
  if (input.action === "start") return { play: view(play) };
  const still = and(eq(gamePlays.id, play.id), eq(gamePlays.status, "playing"));
  if (input.action === "save") { const [saved] = await getDb().update(gamePlays).set({ progress: input.progress, updatedAt: now }).where(still).returning(); return { play: view(saved ?? play) }; }
  if (input.action === "hint") {
    const { settings } = await getGameSettings();
    if (!settings.games[game].hints) throw new PlayError("no_hints", "Hints are off for this puzzle.");
    const hint = hintFor(game, puzzle, input.moves, play.hints);
    const [saved] = await getDb().update(gamePlays).set({ hints: sql`${gamePlays.hints} + 1`, updatedAt: now }).where(still).returning();
    return { play: view(saved ?? play), hint };
  }
  const giveUp = input.action === "reveal"; let score: GameScore;
  if (game === "overprint") {
    const definition = puzzle.definition as unknown as OverprintPuzzle, moves = overprintMoves.safeParse(input.moves ?? []), end = moves.success ? replay(definition, moves.data) : null;
    if (!moves.success || !end) throw new PlayError("bad_moves", "Those moves don’t match this puzzle. Reload to start again.", 400);
    if (!giveUp && !isPrinted(definition, end)) throw new PlayError("not_finished", "The print isn’t finished yet.");
    score = { game, solved: !giveUp, moves: moves.data.length, par: definition.par, hints: play.hints };
  } else if (game === "misprint") {
    const definition = puzzle.definition as unknown as MisprintPuzzle, words = puzzle.answer.words as string[], moves = misprintMoves.safeParse(input.moves ?? []), end = moves.success ? replayMisprint(definition.start, moves.data) : null;
    if (!moves.success || !end || moves.data.length > definition.budget) throw new PlayError("bad_moves", "Those swaps don’t match this puzzle. Reload to start again.", 400);
    if (!giveUp && end.join() !== words.join()) throw new PlayError("not_finished", "At least one line doesn’t fit its clue yet.");
    score = { game, solved: !giveUp, moves: moves.data.length, par: definition.par, hints: play.hints, strokes: strokes(definition.start, words, moves.data) };
  } else {
    const definition = puzzle.definition as unknown as AlibiCase, examined = new Set((input.examined ?? []).filter((id) => definition.exhibits.some((exhibit) => exhibit.id === id))).size;
    if (giveUp) score = { game, solved: false, attempts: play.attempts, examined, hints: play.hints };
    else {
      if (input.action !== "finish" || !input.statement || !input.exhibits?.length) throw new PlayError("incomplete", "Choose a statement and the exhibits that rule it out.", 400);
      const verdict = judge(definition, input.statement, input.exhibits);
      const [counted] = await getDb().update(gamePlays).set({ attempts: sql`${gamePlays.attempts} + 1`, updatedAt: now }).where(still).returning();
      if (!counted) return act(game, edition, player, { action: "start" }, now);
      const left = ALIBI_TRIES - counted.attempts, solved = verdict.statement && verdict.evidence;
      if (!solved && left > 0) return { play: view(counted), verdict: { ...verdict, left } };
      score = { game, solved, attempts: counted.attempts, examined, hints: counted.hints };
    }
  }
  // Kept so the player can see their own finished print again.
  const progress = game === "alibi" ? play.progress : { moves: input.moves ?? [] };
  return finish(edition, play, score, now, revealed(game, puzzle), progress);
}
/** The first finish is the official one. The status check in the update makes sure there is only ever one. */
async function finish(edition: EditionRow, play: PlayRow, score: GameScore, now: Date, answer: Record<string, unknown> | null, progress: Record<string, unknown>): Promise<PlayResult> {
  const onDay = edition.editionDate === editionDay(now) || edition.editionDate === editionDay(play.startedAt);
  const { settings } = await getGameSettings();
  const result = await getDb().transaction(async (tx) => {
    const [saved] = await tx.update(gamePlays).set({ status: score.solved ? "solved" : "missed", score, onDay, progress, finishedAt: now, updatedAt: now }).where(and(eq(gamePlays.id, play.id), eq(gamePlays.status, "playing"))).returning();
    if (!saved) return null;
    return { saved, earned: saved.userClerkId ? await rewardFinish(tx, settings.rewards, edition, saved, now) : [] };
  });
  if (!result) { const current = (await getDb().select().from(gamePlays).where(eq(gamePlays.id, play.id)).limit(1))[0]; return { play: view(current), finish: { score: current.score as GameScore, answer, earned: [], streak: null } }; }
  return { play: view(result.saved), finish: { score, answer, earned: result.earned, streak: await gameStreak(edition.game as GameId, { userClerkId: result.saved.userClerkId, keyHash: result.saved.playerKeyHash }, now) } };
}
async function rewardFinish(tx: Transaction, settings: Parameters<typeof award>[1], edition: EditionRow, play: PlayRow, now: Date): Promise<Earned[]> {
  const user = play.userClerkId!, score = play.score as GameScore;
  if (!score.solved || !edition.editionDate) return [];
  await lockRewards(tx, user);
  const day = editionDay(now), dayStart = new Date(now.getTime() - 24 * 3_600_000), earned: Array<Earned | null> = [], name = edition.game[0].toUpperCase() + edition.game.slice(1);
  const give = (event: Parameters<typeof award>[2]["event"], sourceId: string, reason: string) => award(tx, settings, { userClerkId: user, event, sourceId, day, dayStart, reason }).then((value) => { earned.push(value); });
  const gain = async (achievement: string, reason: string) => { if (await unlock(tx, user, achievement, play.id)) await give("achievement", achievement, reason); };
  await give("game.finished", edition.id, `Finished ${name} ${edition.number}`);
  if (perfect(score)) { await give("game.perfect", edition.id, `Perfect finish on ${name} ${edition.number}`); await gain(`perfect-${edition.game}`, `First perfect ${name}`); }
  await gain(`first-${edition.game}`, `First ${name} finished`);
  if (!play.onDay) return earned.filter((value) => value !== null);
  const [sameDay] = await tx.select({ value: sql<number>`count(distinct ${gameEditions.game})` }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(eq(gamePlays.userClerkId, user), eq(gamePlays.status, "solved"), eq(gamePlays.onDay, true), eq(gameEditions.editionDate, edition.editionDate)));
  if (Number(sameDay?.value ?? 0) === 3) { await give("game.all_three", edition.editionDate, `All three games on ${edition.editionDate}`); await gain("full-edition", "All three games in one day"); }
  const days = await tx.select({ day: gameEditions.editionDate }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(eq(gamePlays.userClerkId, user), eq(gamePlays.status, "solved"), eq(gamePlays.onDay, true), eq(gameEditions.game, edition.game)));
  const run = streak(days.flatMap((row) => row.day ? [row.day] : []), edition.editionDate, (value) => addDays(value, -1), new Set([...await excusedDays(edition.game as GameId), ...await patchedDays(user, edition.game as GameId)])).current;
  if (run && run % 7 === 0) await give("game.streak_7", `${edition.game}:${edition.editionDate}`, `${run} days in a row at ${name}`);
  if (run >= 7) await gain(`week-${edition.game}`, `A week of ${name}`);
  return earned.filter((value) => value !== null);
}
function hintFor(game: GameId, puzzle: Pick<EditionRow, "definition" | "answer">, moves: unknown, used: number): Record<string, unknown> {
  if (game === "overprint") {
    const definition = puzzle.definition as unknown as OverprintPuzzle, parsed = overprintMoves.safeParse(moves ?? []), here = parsed.success ? replay(definition, parsed.data) : null;
    const best = here && solveOverprint({ ...definition, start: here }).best;
    if (!best?.path.length) throw new PlayError("no_hint", "There’s nothing to hint at here.");
    return { move: best.path[0], left: best.moves };
  }
  if (game === "misprint") {
    const definition = puzzle.definition as unknown as MisprintPuzzle, words = puzzle.answer.words as string[], parsed = misprintMoves.safeParse(moves ?? []), lines = parsed.success ? replayMisprint(definition.start, parsed.data) : null;
    if (!lines) throw new PlayError("bad_moves", "Those swaps don’t match this puzzle.", 400);
    const row = lines.findIndex((line, index) => line !== words[index]);
    if (row < 0) throw new PlayError("no_hint", "Every line already fits.");
    const column = [...lines[row]].findIndex((letter, index) => letter !== words[row][index]);
    return { row, column, letter: words[row][column] };
  }
  const answer = puzzle.answer as unknown as AlibiAnswer, definition = puzzle.definition as unknown as AlibiCase;
  if (used === 0) { const honest = definition.statements.filter((statement) => statement.id !== answer.statement); return { cleared: honest.slice(0, Math.ceil(honest.length / 2)).map((statement) => statement.id) }; }
  return { exhibit: answer.proofs[0][0] };
}
export async function gameStreak(game: GameId | null, player: Player, now = new Date()) {
  const who = player.userClerkId ? eq(gamePlays.userClerkId, player.userClerkId) : player.keyHash ? and(eq(gamePlays.playerKeyHash, player.keyHash), isNull(gamePlays.userClerkId)) : null;
  if (!who) return { current: 0, best: 0 };
  const rows = await getDb().select({ day: gameEditions.editionDate }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(who, eq(gamePlays.status, "solved"), eq(gamePlays.onDay, true), game ? eq(gameEditions.game, game) : undefined));
  return streak(rows.flatMap((row) => row.day ? [row.day] : []), editionDay(now), (day) => addDays(day, -1), game ? new Set([...await excusedDays(game), ...(player.userClerkId ? await patchedDays(player.userClerkId, game) : [])]) : new Set());
}
export async function history(player: Player, limit = 400) {
  const who = player.userClerkId ? eq(gamePlays.userClerkId, player.userClerkId) : player.keyHash ? and(eq(gamePlays.playerKeyHash, player.keyHash), isNull(gamePlays.userClerkId)) : null;
  if (!who) return [];
  return getDb().select({ id: gamePlays.id, game: gameEditions.game, number: gameEditions.number, slug: gameEditions.slug, date: gameEditions.editionDate, status: gamePlays.status, score: gamePlays.score, finishedAt: gamePlays.finishedAt, onDay: gamePlays.onDay }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(who).orderBy(desc(gamePlays.startedAt)).limit(limit);
}
/**
 * Moves guest plays into an account at sign-in. An edition the account has already
 * started stays as it was. Awards are keyed to the edition, so nothing pays twice.
 */
export async function claimPlays(userClerkId: string, keyHash: string, now = new Date()): Promise<{ claimed: number; earned: Earned[] }> {
  const { settings } = await getGameSettings();
  return getDb().transaction(async (tx) => {
    await lockRewards(tx, userClerkId);
    const waiting = await tx.select({ play: gamePlays, edition: gameEditions }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(eq(gamePlays.playerKeyHash, keyHash), isNull(gamePlays.userClerkId))).orderBy(gamePlays.startedAt).limit(200);
    const earned: Earned[] = []; let claimed = 0;
    for (const { play, edition } of waiting) {
      const [taken] = await tx.select({ id: gamePlays.id }).from(gamePlays).where(and(eq(gamePlays.editionId, play.editionId), eq(gamePlays.userClerkId, userClerkId))).limit(1);
      if (taken) continue;
      const [mine] = await tx.update(gamePlays).set({ userClerkId, updatedAt: now }).where(and(eq(gamePlays.id, play.id), isNull(gamePlays.userClerkId))).returning();
      if (!mine) continue;
      claimed += 1;
      if (mine.status !== "playing") earned.push(...await rewardFinish(tx, settings.rewards, edition, mine, now));
    }
    return { claimed, earned };
  });
}

/** The player's own finished prints, for their collection only. */
export async function prints(player: Player, limit = 24) {
  const who = player.userClerkId ? eq(gamePlays.userClerkId, player.userClerkId) : player.keyHash ? and(eq(gamePlays.playerKeyHash, player.keyHash), isNull(gamePlays.userClerkId)) : null;
  if (!who) return [];
  const rows = await getDb().select({ play: gamePlays, edition: gameEditions }).from(gamePlays).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id)).where(and(who, eq(gameEditions.game, "overprint"), eq(gamePlays.status, "solved"))).orderBy(desc(gamePlays.finishedAt)).limit(limit);
  const made = await Promise.all(rows.map(async ({ play, edition }) => { const puzzle = (await editionAtRevision(edition, play.editionRevision)).definition as unknown as OverprintPuzzle, moves = overprintMoves.safeParse(play.progress.moves), placements = moves.success ? replay(puzzle, moves.data) : null; return placements ? [{ key: edition.slug ?? String(edition.number), label: edition.number ? `#${edition.number}` : edition.title ?? "Special", puzzle, placements }] : []; }));
  return made.flat();
}

export type ResultSnapshot = { game: GameId; edition: string; score: GameScore; finished: string };
/** Makes a public page for one finished play. The address is random and only its hash is stored. */
export async function createResultLink(edition: EditionRow, player: Player, now = new Date()) {
  const play = await findPlay(edition.id, player);
  if (!play || play.status === "playing") throw new PlayError("not_finished", "Finish the puzzle before sharing a result.");
  const { settings } = await getGameSettings(), token = randomBytes(18).toString("base64url");
  const snapshot: ResultSnapshot = { game: edition.game as GameId, edition: edition.slug ?? String(edition.number), score: play.score as GameScore, finished: editionDay(play.finishedAt ?? now) };
  await getDb().transaction(async (tx) => {
    await tx.update(gameResultLinks).set({ revokedAt: now }).where(and(eq(gameResultLinks.playId, play.id), isNull(gameResultLinks.revokedAt)));
    await tx.insert(gameResultLinks).values({ tokenHash: hashSecret(token), playId: play.id, snapshot, expiresAt: new Date(now.getTime() + settings.resultLinkDays * 86_400_000) });
  });
  return { token, snapshot };
}
export async function revokeResultLink(edition: EditionRow, player: Player, now = new Date()) {
  const play = await findPlay(edition.id, player);
  if (!play) return 0;
  return (await getDb().update(gameResultLinks).set({ revokedAt: now }).where(and(eq(gameResultLinks.playId, play.id), isNull(gameResultLinks.revokedAt))).returning({ id: gameResultLinks.id })).length;
}
export async function readResultLink(token: string, now = new Date()): Promise<{ snapshot: ResultSnapshot; edition: EditionRow } | null> {
  if (!/^[\w-]{24}$/.test(token)) return null;
  const [row] = await getDb().select({ snapshot: gameResultLinks.snapshot, edition: gameEditions }).from(gameResultLinks).innerJoin(gamePlays, eq(gameResultLinks.playId, gamePlays.id)).innerJoin(gameEditions, eq(gamePlays.editionId, gameEditions.id))
    .where(and(eq(gameResultLinks.tokenHash, hashSecret(token)), isNull(gameResultLinks.revokedAt), gt(gameResultLinks.expiresAt, now), isNotNull(gamePlays.finishedAt))).limit(1);
  return row && isOpen(row.edition, editionDay(now)) ? { snapshot: row.snapshot as ResultSnapshot, edition: row.edition } : null;
}
