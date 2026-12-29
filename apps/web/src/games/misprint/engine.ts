/*
 * Misprint. Four lines of type, each with a clue. A move swaps two pieces in
 * the same column, so it always changes two lines at once.
 */
export const LINES = 4;
export const WIDTH = 5;
export type MisprintPuzzle = { clues: string[]; start: string[]; par: number; budget: number };
export type MisprintMove = { column: number; a: number; b: number };

export const legalMove = (move: MisprintMove) => [move.column, move.a, move.b].every(Number.isInteger) && move.column >= 0 && move.column < WIDTH && move.a >= 0 && move.a < LINES && move.b >= 0 && move.b < LINES && move.a !== move.b;
export function swap(lines: readonly string[], { column, a, b }: MisprintMove): string[] {
  const grid = lines.map((line) => [...line]);
  [grid[a][column], grid[b][column]] = [grid[b][column], grid[a][column]];
  return grid.map((line) => line.join(""));
}
/** Swapping two pieces that carry the same letter changes nothing, so it is not a move. */
export const changesType = (lines: readonly string[], move: MisprintMove) => legalMove(move) && lines[move.a][move.column] !== lines[move.b][move.column];
export function replayMisprint(start: readonly string[], moves: readonly MisprintMove[]): string[] | null {
  let lines = [...start];
  for (const move of moves) { if (!changesType(lines, move)) return null; lines = swap(lines, move); }
  return lines;
}
const orders = (function permute(items: number[]): number[][] { return items.length < 2 ? [items] : items.flatMap((item, index) => permute(items.filter((_, at) => at !== index)).map((rest) => [item, ...rest])); })([0, 1, 2, 3]);
/** Fewest swaps to turn one column into another, trying every way to pair repeated letters. */
function columnSwaps(from: string, to: string): number {
  let best = Infinity;
  for (const order of orders) {
    if (order.some((source, target) => from[source] !== to[target])) continue;
    const seen = new Set<number>(); let cycles = 0;
    for (let index = 0; index < order.length; index += 1) { if (seen.has(index)) continue; cycles += 1; for (let at = index; !seen.has(at); at = order[at]) seen.add(at); }
    best = Math.min(best, order.length - cycles);
  }
  return best;
}
/** Each swap touches one column only, so the proven minimum is the sum of the columns. */
export const misprintPar = (start: readonly string[], answer: readonly string[]) => Array.from({ length: WIDTH }, (_, column) => columnSwaps(start.map((line) => line[column]).join(""), answer.map((line) => line[column]).join(""))).reduce((sum, value) => sum + value, 0);
/** What each move did, for the correction strokes: how many of the two lines it left finished. */
export function strokes(start: readonly string[], answer: readonly string[], moves: readonly MisprintMove[]): Array<0 | 1 | 2> {
  let lines = [...start];
  return moves.map((move) => { const before = lines; lines = swap(lines, move); return [move.a, move.b].filter((row) => lines[row] === answer[row] && before[row] !== answer[row]).length as 0 | 1 | 2; });
}
/** Lets a board notice it is finished without holding the words. It says nothing about single lines, and the server still decides. */
export function boardCheck(lines: readonly string[]): number { let value = 2166136261; for (const letter of lines.join("|")) value = Math.imul(value ^ letter.charCodeAt(0), 16777619); return value >>> 0; }
