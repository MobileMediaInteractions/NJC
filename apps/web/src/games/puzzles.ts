import type { AlibiAnswer, AlibiCase } from "./alibi/engine";
import { exhibitsAgree, proofsFor } from "./alibi/engine";
import { ALIBI_GENERATOR, generateAlibi } from "./alibi/generate";
import { LINES, misprintPar, WIDTH, type MisprintPuzzle } from "./misprint/engine";
import { fillings, generateMisprint, MISPRINT_GENERATOR } from "./misprint/generate";
import type { OverprintPuzzle } from "./overprint/engine";
import { platePositions } from "./overprint/engine";
import { generateOverprint, OVERPRINT_GENERATOR } from "./overprint/generate";
import { solveOverprint } from "./overprint/solve";
import type { GameDifficulty, GameId } from "./registry";

export type Definitions = { overprint: OverprintPuzzle; alibi: AlibiCase; misprint: MisprintPuzzle };
export type Answers = { overprint: Record<string, never>; alibi: AlibiAnswer; misprint: { words: string[] } };
export type Made = { definition: Record<string, unknown>; answer: Record<string, unknown>; generatorVersion: number };

/** One checked puzzle. Tries variations of the seed, so one unlucky seed cannot leave a day empty. */
export function makePuzzle(game: GameId, seed: string, difficulty: GameDifficulty, avoid?: ReadonlySet<string>): Made {
  for (let variation = 0; variation < 20; variation += 1) {
    const key = variation ? `${seed}~${variation}` : seed;
    const made = game === "overprint" ? wrap(generateOverprint(key, difficulty), {}, OVERPRINT_GENERATOR)
      : game === "alibi" ? (() => { const result = generateAlibi(key, difficulty); return result && wrap(result.game, result.answer, ALIBI_GENERATOR); })()
      : (() => { const result = generateMisprint(key, difficulty, avoid); return result && wrap(result.puzzle, { words: result.answer }, MISPRINT_GENERATOR); })();
    if (made && !problems(game, made.definition, made.answer).length) return made;
  }
  throw new Error(`No valid ${game} puzzle for this seed`);
}
const wrap = (definition: object | null, answer: object, generatorVersion: number): Made | null => definition ? { definition: definition as Record<string, unknown>, answer: answer as Record<string, unknown>, generatorVersion } : null;

/** Everything that would make a puzzle unfair or unsolvable, in words an editor can act on. */
export function problems(game: GameId, definition: Record<string, unknown>, answer: Record<string, unknown>): string[] {
  const found: string[] = [];
  try {
    if (game === "overprint") {
      const puzzle = definition as unknown as OverprintPuzzle;
      if (puzzle.size !== 6 || puzzle.plates.length !== 3 || puzzle.start.length !== 3) return ["An Overprint needs three plates on a six-square sheet."];
      if (puzzle.plates.some((plate) => plate.length < 3 || plate.length > 14)) found.push("Each plate needs between 3 and 14 squares.");
      if (puzzle.plates.some((plate, index) => !platePositions(plate, puzzle.start[index], puzzle.size))) return [...found, "A plate starts off the sheet."];
      if (puzzle.marks.length < 2) found.push("Mark at least two squares.");
      const { best } = solveOverprint(puzzle);
      if (!best) found.push("No arrangement of these plates prints these marks.");
      else { if (best.moves < 2) found.push("This takes fewer than two moves."); if (best.moves !== puzzle.par) found.push(`Par should be ${best.moves}.`); }
    } else if (game === "misprint") {
      const puzzle = definition as unknown as MisprintPuzzle, words = (answer as Answers["misprint"]).words;
      if (words.length !== LINES || puzzle.start.length !== LINES || puzzle.clues.length !== LINES || [...words, ...puzzle.start].some((line) => !/^[A-Z]{5}$/.test(line))) return ["A Misprint needs four five-letter words, each with a clue."];
      if (puzzle.clues.some((clue, row) => clue.trim().length < 3 || clue.toUpperCase().includes(words[row]))) found.push("Each line needs a clue that doesn’t contain its word.");
      if (new Set(words).size !== LINES) found.push("Use four different words.");
      const par = misprintPar(puzzle.start, words);
      if (!Number.isFinite(par)) return [...found, "The starting letters can’t make these words. Swaps only happen within a column."];
      if (par < 2) found.push("This takes fewer than two swaps.");
      if (par !== puzzle.par) found.push(`Par should be ${par}.`);
      if (puzzle.budget < par) found.push("There aren’t enough swaps to finish.");
      if (Array.from({ length: WIDTH }, (_, column) => new Set(words.map((line) => line[column])).size).some((size) => size < 2)) found.push("One column has the same letter in every line.");
      if (new Set(fillings(words, [...words.map((entry) => ({ word: entry, clue: "" }))]).map((set) => [...set].sort().join())).size !== 1) found.push("These letters can be read more than one way.");
    } else {
      const puzzle = definition as unknown as AlibiCase, stored = answer as Answers["alibi"];
      if (puzzle.statements.length < 3 || puzzle.exhibits.length < 2) found.push("A case needs at least three statements and two exhibits.");
      if (!exhibitsAgree(puzzle)) found.push("Two exhibits contradict each other.");
      const impossible = puzzle.statements.filter((statement) => proofsFor(puzzle, statement).length);
      if (impossible.length !== 1) found.push(impossible.length ? `${impossible.length} statements can be ruled out. There must be exactly one.` : "Nothing rules out any statement.");
      else if (impossible[0].id !== stored.statement) found.push("The stored answer names a different statement.");
      if (!stored.ending?.trim()) found.push("Write what really happened, for after the case closes.");
    }
  } catch { found.push("This puzzle is incomplete."); }
  return found;
}
