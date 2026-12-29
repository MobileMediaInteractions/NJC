/*
 * Overprint. Slide and turn three plates so two inks meet on every marked
 * square and nowhere else. Everything here is exact and has no rendering.
 */
export const SHEET = 6;
export type Cell = readonly [row: number, column: number];
/** Where a plate sits: its top-left corner and quarter turns clockwise. */
export type Placement = { row: number; column: number; turn: number };
export type OverprintPuzzle = { size: number; plates: Cell[][]; start: Placement[]; marks: number[]; par: number };
export type OverprintMove = { plate: number; kind: "up" | "down" | "left" | "right" | "turn" | "back" };
export const moveKinds = ["up", "down", "left", "right", "turn", "back"] as const;

export function normalise(cells: readonly Cell[]): Cell[] {
  const row = Math.min(...cells.map((cell) => cell[0])), column = Math.min(...cells.map((cell) => cell[1]));
  return cells.map((cell) => [cell[0] - row, cell[1] - column] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
export function turned(cells: readonly Cell[], turns: number): Cell[] {
  let result = normalise(cells);
  for (let index = 0; index < ((turns % 4) + 4) % 4; index += 1) { const height = Math.max(...result.map((cell) => cell[0])); result = normalise(result.map(([row, column]) => [column, height - row] as const)); }
  return result;
}
export function platePositions(cells: readonly Cell[], placement: Placement, size = SHEET): number[] | null {
  const positions: number[] = [];
  for (const [row, column] of turned(cells, placement.turn)) {
    const y = row + placement.row, x = column + placement.column;
    if (y < 0 || x < 0 || y >= size || x >= size) return null;
    positions.push(y * size + x);
  }
  return positions;
}
/** The plate after a move, or null when it would leave the sheet. A turn at the edge shifts the plate back on. */
export function applyMove(cells: readonly Cell[], placement: Placement, kind: OverprintMove["kind"], size = SHEET): Placement | null {
  if (kind === "turn" || kind === "back") {
    const turn = (placement.turn + (kind === "turn" ? 1 : 3)) % 4, shape = turned(cells, turn);
    const height = Math.max(...shape.map((cell) => cell[0])) + 1, width = Math.max(...shape.map((cell) => cell[1])) + 1;
    return { turn, row: Math.min(placement.row, size - height), column: Math.min(placement.column, size - width) };
  }
  const next = { ...placement, row: placement.row + (kind === "up" ? -1 : kind === "down" ? 1 : 0), column: placement.column + (kind === "left" ? -1 : kind === "right" ? 1 : 0) };
  return platePositions(cells, next, size) ? next : null;
}
export function inkLayers(puzzle: Pick<OverprintPuzzle, "size" | "plates">, placements: readonly Placement[]): number[] {
  const layers = new Array<number>(puzzle.size ** 2).fill(0);
  puzzle.plates.forEach((plate, index) => { for (const position of platePositions(plate, placements[index], puzzle.size) ?? []) layers[position] += 1; });
  return layers;
}
/** Squares that are wrong: a mark without exactly two inks, or two or more inks where there is no mark. */
export function wrongSquares(puzzle: OverprintPuzzle, placements: readonly Placement[]): number[] {
  const marks = new Set(puzzle.marks);
  return inkLayers(puzzle, placements).flatMap((count, index) => (marks.has(index) ? count !== 2 : count > 1) ? [index] : []);
}
export const isPrinted = (puzzle: OverprintPuzzle, placements: readonly Placement[]) => wrongSquares(puzzle, placements).length === 0;

/** Replays a move list from the start. Returns null when any move was not legal. */
export function replay(puzzle: OverprintPuzzle, moves: readonly OverprintMove[]): Placement[] | null {
  const placements = puzzle.start.map((placement) => ({ ...placement }));
  for (const move of moves) {
    const plate = puzzle.plates[move.plate];
    const next = plate ? applyMove(plate, placements[move.plate], move.kind, puzzle.size) : null;
    if (!next) return null;
    placements[move.plate] = next;
  }
  return placements;
}
