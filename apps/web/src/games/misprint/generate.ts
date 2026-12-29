import { createRandom } from "../random";
import { LINES, misprintPar, swap, WIDTH, type MisprintPuzzle } from "./engine";
import { vocabulary, type Entry } from "./vocabulary";

export const MISPRINT_GENERATOR = 1;
export type MisprintDifficulty = "gentle" | "steady" | "tricky";
const rules: Record<MisprintDifficulty, { par: [number, number]; spare: number; kept: number }> = {
  gentle: { par: [4, 5], spare: 4, kept: 1 },
  steady: { par: [6, 8], spare: 4, kept: 0 },
  tricky: { par: [9, 11], spare: 3, kept: 0 },
};
/**
 * Every full arrangement of the type whose four lines are all words we clue.
 * A second arrangement would only matter if it fitted the same clues in order.
 */
export function fillings(lines: readonly string[], words: readonly Entry[] = vocabulary): string[][] {
  const pool = Array.from({ length: WIDTH }, (_, column) => lines.map((line) => line[column]));
  const usable = words.map((entry) => entry.word).filter((word) => [...word].every((letter, column) => pool[column].includes(letter)));
  const found: string[][] = [];
  const place = (rows: string[], left: string[][]) => {
    if (rows.length === LINES) { found.push(rows); return; }
    for (const word of usable) {
      if ([...word].some((letter, column) => !left[column].includes(letter))) continue;
      place([...rows, word], left.map((letters, column) => { const at = letters.indexOf(word[column]); return letters.filter((_, index) => index !== at); }));
    }
  };
  place([], pool);
  return found;
}
export function generateMisprint(seed: string, difficulty: MisprintDifficulty, avoid: ReadonlySet<string> = new Set(), onReject?: (reason: "words" | "par" | "start" | "ambiguous") => void): { puzzle: MisprintPuzzle; answer: string[] } | null {
  const random = createRandom(`misprint/${MISPRINT_GENERATOR}/${difficulty}/${seed}`), rule = rules[difficulty];
  const choices = vocabulary.filter((entry) => !avoid.has(entry.word));
  for (let attempt = 0; attempt < 800; attempt += 1) {
    const entries = random.shuffle(choices).slice(0, LINES), answer = entries.map((entry) => entry.word);
    if (entries.length < LINES) return null;
    // Too many repeated letters in a column leaves nothing to decide there.
    const variety = Array.from({ length: WIDTH }, (_, column) => new Set(answer.map((word) => word[column])).size);
    if (variety.some((count) => count < 2) || variety.filter((count) => count === 4).length < 3) { onReject?.("words"); continue; }
    let start = [...answer];
    for (let step = 0; step < 14; step += 1) { const a = random.int(LINES), b = (a + 1 + random.int(LINES - 1)) % LINES; start = swap(start, { column: random.int(WIDTH), a, b }); }
    const par = misprintPar(start, answer);
    if (par < rule.par[0] || par > rule.par[1]) { onReject?.("par"); continue; }
    const intact = start.filter((line, row) => line === answer[row]).length;
    if (intact > rule.kept || start.some((line, row) => line !== answer[row] && vocabulary.some((entry) => entry.word === line))) { onReject?.("start"); continue; }
    // The clues fix the order, so the same words in another order are not a second answer.
    const orderless = new Set(fillings(answer).map((words) => [...words].sort().join()));
    if (orderless.size > 1) { onReject?.("ambiguous"); continue; }
    return { puzzle: { clues: entries.map((entry) => entry.clue), start, par, budget: par + rule.spare }, answer };
  }
  return null;
}
