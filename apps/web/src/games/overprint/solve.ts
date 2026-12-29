import { applyMove, moveKinds, platePositions, type Cell, type OverprintMove, type OverprintPuzzle, type Placement } from "./engine";

// Written without literals so the code builds for older browsers. A sheet has 36 squares, too many for 32-bit masks.
const none = BigInt(0), one = BigInt(1);
type Node = { placement: Placement; distance: number; from: number; kind: OverprintMove["kind"] | null; mask: bigint };
/** Every place one plate can reach, with the fewest moves to get there. */
function reach(plate: readonly Cell[], start: Placement, size: number): Node[] {
  const key = (placement: Placement) => placement.turn * 10_000 + placement.row * 100 + placement.column;
  const mask = (placement: Placement) => (platePositions(plate, placement, size) ?? []).reduce((bits, position) => bits | (one << BigInt(position)), none);
  const nodes: Node[] = [{ placement: start, distance: 0, from: -1, kind: null, mask: mask(start) }], seen = new Set([key(start)]);
  for (let index = 0; index < nodes.length; index += 1) for (const kind of moveKinds) {
    const next = applyMove(plate, nodes[index].placement, kind, size);
    if (!next || seen.has(key(next))) continue;
    seen.add(key(next)); nodes.push({ placement: next, distance: nodes[index].distance + 1, from: index, kind, mask: mask(next) });
  }
  return nodes;
}
export type OverprintSolution = { moves: number; path: OverprintMove[]; placements: Placement[] };
/**
 * Exhaustive. A move changes one plate and plates never block each other, so the
 * fewest moves to an arrangement is the sum of each plate's own shortest route.
 * Checking every arrangement therefore proves the minimum.
 */
export function solveOverprint(puzzle: Pick<OverprintPuzzle, "size" | "plates" | "start" | "marks">): { best: OverprintSolution | null; prints: number; arrangements: number } {
  const [a, b, c] = puzzle.plates.map((plate, index) => reach(plate, puzzle.start[index], puzzle.size));
  const marks = puzzle.marks.reduce((bits, position) => bits | (one << BigInt(position)), none);
  const lastByMask = new Map<bigint, number>();
  c.forEach((node, index) => { if (!lastByMask.has(node.mask)) lastByMask.set(node.mask, index); });
  const distinctC = [...lastByMask];
  let best: [number, number, number] | null = null, moves = Infinity;
  const prints = new Set<string>(), seenPair = new Map<string, number>();
  for (let i = 0; i < a.length; i += 1) for (let j = 0; j < b.length; j += 1) {
    const both = a[i].mask & b[j].mask;
    if (both & ~marks) continue;
    const either = a[i].mask | b[j].mask, missing = marks & ~both;
    // The last plate must cover each remaining mark over one ink, and touch no other ink.
    if (missing & ~either) continue;
    const pair = `${a[i].mask}/${b[j].mask}`, distance = a[i].distance + b[j].distance;
    if ((seenPair.get(pair) ?? Infinity) <= distance) continue;
    seenPair.set(pair, distance);
    for (const [mask, k] of distinctC) {
      if ((mask & either) !== missing) continue;
      prints.add(`${pair}/${mask}`);
      const total = distance + c[k].distance;
      if (total < moves) { moves = total; best = [i, j, k]; }
    }
  }
  if (!best) return { best: null, prints: 0, arrangements: a.length * b.length * c.length };
  const routes = [a, b, c], path: OverprintMove[] = [];
  best.forEach((target, plate) => { const part: OverprintMove[] = []; for (let node = routes[plate][target]; node.kind; node = routes[plate][node.from]) part.unshift({ plate, kind: node.kind }); path.push(...part); });
  return { best: { moves, path, placements: best.map((node, index) => routes[index][node].placement) }, prints: prints.size, arrangements: a.length * b.length * c.length };
}
