import "server-only";

import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { gameEditionRevisions, gameEditions } from "@harborline/backend/schema";
import { addDays, dayForNumber, daysBetween, difficultyForDay, editionDay, FIRST_EDITION_DATE, numberForDay } from "@/games/calendar";
import { boardCheck } from "@/games/misprint/engine";
import { makePuzzle } from "@/games/puzzles";
import { gameIds, type GameDifficulty, type GameId } from "@/games/registry";

export type EditionRow = typeof gameEditions.$inferSelect;
/** What a player may see. The answer, seed and staff notes stay behind. */
export type PublicEdition = { id: string; game: GameId; number: number | null; slug: string | null; date: string | null; title: string | null; difficulty: GameDifficulty; revision: number; definition: Record<string, unknown> };
export const publicEdition = (row: EditionRow): PublicEdition => ({ id: row.id, game: row.game as GameId, number: row.number, slug: row.slug, date: row.editionDate, title: row.title, difficulty: row.difficulty as GameDifficulty, revision: row.revision, definition: row.game === "misprint" ? { ...row.definition, check: boardCheck(row.answer.words as string[]) } : row.definition });

/** Open means its day has arrived in New Jersey. No job has to run at midnight. */
export const isOpen = (row: Pick<EditionRow, "status" | "editionDate">, today = editionDay()) => row.status === "published" || (row.status === "scheduled" && Boolean(row.editionDate) && row.editionDate! <= today);

const recentWords = async (day: string) => {
  const rows = await getDb().select({ answer: gameEditions.answer }).from(gameEditions).where(and(eq(gameEditions.game, "misprint"), gte(gameEditions.editionDate, addDays(day, -30)), lte(gameEditions.editionDate, addDays(day, 30))));
  return new Set(rows.flatMap((row) => (row.answer as { words?: string[] }).words ?? []));
};
/** Creates one day's puzzle if nobody has. Two callers racing end with the same single row. */
export async function ensureEdition(game: GameId, day: string): Promise<EditionRow> {
  const find = async () => (await getDb().select().from(gameEditions).where(and(eq(gameEditions.game, game), eq(gameEditions.editionDate, day))).limit(1))[0];
  const existing = await find();
  if (existing) return existing;
  const seed = randomBytes(16).toString("hex"), difficulty = difficultyForDay(day);
  const made = makePuzzle(game, seed, difficulty, game === "misprint" ? await recentWords(day) : undefined);
  const [created] = await getDb().insert(gameEditions).values({ game, number: numberForDay(day), editionDate: day, difficulty, seed, ...made }).onConflictDoNothing().returning();
  return created ?? (await find())!;
}
/** Fills every missing day ahead. Safe to run as often as anyone likes. */
export async function replenish(days: number, now = new Date()) {
  const today = editionDay(now), last = addDays(today, days - 1);
  const have = await getDb().select({ game: gameEditions.game, day: gameEditions.editionDate }).from(gameEditions).where(and(gte(gameEditions.editionDate, today), lte(gameEditions.editionDate, last)));
  const known = new Set(have.map((row) => `${row.game}/${row.day}`)), failed: string[] = []; let created = 0;
  for (let index = 0; index < days; index += 1) for (const game of gameIds) {
    const day = addDays(today, index);
    if (known.has(`${game}/${day}`)) continue;
    try { await ensureEdition(game, day); created += 1; } catch (error) { failed.push(`${game}/${day}`); console.error("A puzzle could not be generated", { game, day, error }); }
  }
  return { created, failed };
}
/** Today's edition, made on the spot when the overnight job was missed. */
export async function todaysEdition(game: GameId, now = new Date()): Promise<EditionRow | null> {
  if (!hasDatabase()) return null;
  const today = editionDay(now);
  if (daysBetween(FIRST_EDITION_DATE, today) < 0) return null;
  return ensureEdition(game, today);
}
/** By number or special name. Only what is open, or withdrawn so the page can say so. */
export async function findEdition(game: GameId, key: string, now = new Date()): Promise<{ row: EditionRow; open: boolean } | null> {
  if (!hasDatabase()) return null;
  const today = editionDay(now);
  if (/^[1-9]\d{0,4}$/.test(key)) {
    const number = Number(key), day = dayForNumber(number);
    if (day > today) return null;
    const [row] = await getDb().select().from(gameEditions).where(and(eq(gameEditions.game, game), eq(gameEditions.number, number))).limit(1);
    const found = row ?? (day === today ? await ensureEdition(game, day) : null);
    return found && found.status !== "draft" ? { row: found, open: isOpen(found, today) } : null;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 80) return null;
  const [row] = await getDb().select().from(gameEditions).where(and(eq(gameEditions.game, game), eq(gameEditions.slug, key))).limit(1);
  return row && ["published", "withdrawn"].includes(row.status) ? { row, open: row.status === "published" } : null;
}
/** The exact puzzle a player started, even if an editor has corrected it since. */
export async function editionAtRevision(row: EditionRow, revision: number): Promise<Pick<EditionRow, "definition" | "answer">> {
  if (row.revision === revision) return row;
  const [old] = await getDb().select().from(gameEditionRevisions).where(and(eq(gameEditionRevisions.editionId, row.id), eq(gameEditionRevisions.revision, revision))).limit(1);
  return old ?? row;
}
export async function archive(game: GameId, days: number, now = new Date()) {
  const today = editionDay(now);
  return getDb().select({ number: gameEditions.number, date: gameEditions.editionDate, difficulty: gameEditions.difficulty }).from(gameEditions)
    .where(and(eq(gameEditions.game, game), inArray(gameEditions.status, ["scheduled", "published"]), lte(gameEditions.editionDate, today), gte(gameEditions.editionDate, addDays(today, -days)))).orderBy(desc(gameEditions.editionDate)).limit(400);
}
export const specials = (game: GameId) => getDb().select({ slug: gameEditions.slug, title: gameEditions.title, difficulty: gameEditions.difficulty }).from(gameEditions).where(and(eq(gameEditions.game, game), eq(gameEditions.status, "published"), ne(gameEditions.slug, ""))).orderBy(asc(gameEditions.title));
/** Days a withdrawn puzzle took away. Streaks step over them. */
export async function excusedDays(game: GameId) { return new Set((await getDb().select({ day: gameEditions.editionDate }).from(gameEditions).where(and(eq(gameEditions.game, game), eq(gameEditions.status, "withdrawn")))).flatMap((row) => row.day ? [row.day] : [])); }
