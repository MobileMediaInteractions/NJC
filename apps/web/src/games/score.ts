import type { GameId } from "./registry";

/** What the server records for a finish. Nothing here says how the puzzle was solved. */
export type GameScore =
  | { game: "overprint"; solved: boolean; moves: number; par: number; hints: number }
  | { game: "misprint"; solved: boolean; moves: number; par: number; hints: number; strokes: Array<0 | 1 | 2> }
  | { game: "alibi"; solved: boolean; attempts: number; examined: number; hints: number };

export const assisted = (score: GameScore) => score.hints > 0;
export const perfect = (score: GameScore) => score.solved && !assisted(score) && (score.game === "alibi" ? score.attempts === 1 : score.moves === score.par);
const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;
const small = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (value: number) => small[value] ?? String(value);

/** The outcome in a few words, for a caption, a heading or a picture. */
export function outcome(score: GameScore): string {
  if (!score.solved) return score.game === "alibi" ? "Case still open" : score.game === "misprint" ? "Proof not passed" : "Print not finished";
  if (score.game === "alibi") return score.attempts === 1 ? "Case closed, first try" : `Case closed, ${word(score.attempts)} tries`;
  return count(score.moves, score.game === "misprint" ? "swap" : "move");
}
export function detail(score: GameScore): string {
  const parts: string[] = [];
  if (score.solved && score.game !== "alibi") { const over = score.moves - score.par; parts.push(over <= 0 ? "the fewest possible" : `${word(over)} over par`); }
  if (score.game === "alibi") parts.push(`${count(score.examined, "exhibit")} examined`);
  parts.push(score.hints ? count(score.hints, "hint") : "no hints");
  return parts.join(", ");
}
export const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Text that works in any chat. The marks are original to each game and say nothing about the answer. */
export function textMark(score: GameScore): string {
  if (score.game === "overprint") { const over = Math.max(0, score.moves - score.par); return score.solved ? `◎${"○".repeat(Math.min(over, 8))}` : "◌"; }
  if (score.game === "misprint") return score.strokes.map((stroke) => (stroke === 2 ? "≠" : stroke === 1 ? "–" : "·")).join(" ");
  return score.solved ? `▣${"▢".repeat(Math.max(0, score.attempts - 1))}` : "▢▢▢";
}
export type Streak = { current: number; best: number };
/** Counts back from today, or from yesterday when today is still unplayed. Excused days neither add nor break. */
export function streak(days: Iterable<string>, today: string, back: (day: string) => string, excused: ReadonlySet<string> = new Set()): Streak {
  const played = new Set(days), run = (from: string) => { let length = 0; for (let day = from; played.has(day) || excused.has(day); day = back(day)) if (played.has(day)) length += 1; return length; };
  const current = run(played.has(today) || excused.has(today) ? today : back(today));
  return { current, best: Math.max(current, ...[...played].map(run), 0) };
}
export const scoreGame = (score: GameScore): GameId => score.game;
