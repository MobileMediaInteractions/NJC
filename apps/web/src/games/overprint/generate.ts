import { createRandom, type Random } from "../random";
import { applyMove, isPrinted, moveKinds, normalise, platePositions, SHEET, turned, wrongSquares, type Cell, type OverprintPuzzle, type Placement } from "./engine";
import { solveOverprint } from "./solve";

export const OVERPRINT_GENERATOR = 1;
export type Difficulty = "gentle" | "steady" | "tricky";
const shapes: Record<Difficulty, { squares: number; box: number; marks: [number, number]; par: [number, number]; prints: number }> = {
  gentle: { squares: 6, box: 4, marks: [4, 7], par: [3, 6], prints: 10 },
  steady: { squares: 7, box: 4, marks: [6, 8], par: [6, 8], prints: 3 },
  tricky: { squares: 9, box: 4, marks: [8, 12], par: [8, 11], prints: 1 },
};
function plate(random: Random, squares: number, box: number): Cell[] {
  const cells = new Map<string, Cell>([["0,0", [0, 0]]]);
  for (let tries = 0; cells.size < squares && tries < 400; tries += 1) {
    const [row, column] = random.pick([...cells.values()]), [dy, dx] = random.pick([[0, 1], [1, 0], [0, -1], [-1, 0]] as const);
    const next = [...cells.values(), [row + dy, column + dx] as const], rows = next.map((cell) => cell[0]), columns = next.map((cell) => cell[1]);
    if (Math.max(...rows) - Math.min(...rows) >= box || Math.max(...columns) - Math.min(...columns) >= box) continue;
    cells.set(`${row + dy},${column + dx}`, [row + dy, column + dx]);
  }
  return normalise([...cells.values()]);
}
const same = (a: readonly Cell[], b: readonly Cell[]) => [0, 1, 2, 3].some((turn) => JSON.stringify(turned(a, turn)) === JSON.stringify(normalise(b)));
const solidBlock = (cells: readonly Cell[]) => (Math.max(...cells.map((cell) => cell[0])) + 1) * (Math.max(...cells.map((cell) => cell[1])) + 1) === cells.length;

/** Moves only toward fewer wrong squares. A puzzle it can finish needs no planning. */
export function greedyFinishes(puzzle: OverprintPuzzle, limit = 24) {
  let placements = puzzle.start, wrong = wrongSquares(puzzle, placements).length;
  for (let step = 0; step < limit && wrong; step += 1) {
    let best: Placement[] | null = null;
    puzzle.plates.forEach((cells, index) => moveKinds.forEach((kind) => { const next = applyMove(cells, placements[index], kind, puzzle.size); if (!next) return; const attempt = placements.map((placement, at) => at === index ? next : placement), count = wrongSquares(puzzle, attempt).length; if (count < wrong) { wrong = count; best = attempt; } }));
    if (!best) return false;
    placements = best;
  }
  return wrong === 0;
}
export type Rejection = "shapes" | "print" | "start" | "par" | "ambiguous" | "greedy";
export function generateOverprint(seed: string, difficulty: Difficulty, onReject?: (reason: Rejection) => void): OverprintPuzzle | null {
  const random = createRandom(`overprint/${OVERPRINT_GENERATOR}/${difficulty}/${seed}`), rule = shapes[difficulty], size = SHEET;
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const plates = [0, 1, 2].map(() => plate(random, rule.squares, rule.box));
    if (plates.some((cells) => cells.length !== rule.squares || solidBlock(cells)) || same(plates[0], plates[1]) || same(plates[1], plates[2]) || same(plates[0], plates[2])) { onReject?.("shapes"); continue; }
    const place = (cells: readonly Cell[]): Placement => { const turn = random.int(4), shape = turned(cells, turn); return { turn, row: random.int(size - Math.max(...shape.map((cell) => cell[0]))), column: random.int(size - Math.max(...shape.map((cell) => cell[1]))) }; };
    const solved = plates.map(place), counts = new Array<number>(size * size).fill(0);
    plates.forEach((cells, index) => platePositions(cells, solved[index], size)!.forEach((position) => { counts[position] += 1; }));
    const marks = counts.flatMap((count, index) => count === 2 ? [index] : []);
    const pairs = [[0, 1], [1, 2], [0, 2]].filter(([x, y]) => { const other = new Set(platePositions(plates[y], solved[y], size)!); return platePositions(plates[x], solved[x], size)!.some((position) => other.has(position)); }).length;
    // Every plate has to matter, and no square can carry three inks in the finished print.
    if (counts.some((count) => count > 2) || marks.length < rule.marks[0] || marks.length > rule.marks[1] || pairs < (difficulty === "gentle" ? 2 : 3)) { onReject?.("print"); continue; }
    for (let shuffle = 0; shuffle < 12; shuffle += 1) {
      const puzzle: OverprintPuzzle = { size, plates, start: plates.map(place), marks, par: 0 };
      if (isPrinted(puzzle, puzzle.start) || wrongSquares(puzzle, puzzle.start).length < marks.length - 1) { onReject?.("start"); continue; }
      const { best, prints } = solveOverprint(puzzle);
      if (!best || best.moves < rule.par[0] || best.moves > rule.par[1] || new Set(best.path.map((move) => move.plate)).size < 2) { onReject?.("par"); continue; }
      if (prints > rule.prints) { onReject?.("ambiguous"); break; }
      puzzle.par = best.moves;
      if (difficulty !== "gentle" && greedyFinishes(puzzle)) { onReject?.("greedy"); continue; }
      return puzzle;
    }
  }
  return null;
}
