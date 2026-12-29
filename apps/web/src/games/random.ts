/** Deterministic randomness. The same seed gives the same puzzle on every machine. */
export type Random = { next(): number; int(limit: number): number; pick<T>(items: readonly T[]): T; shuffle<T>(items: readonly T[]): T[] };

export function createRandom(seed: string): Random {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const int = (limit: number) => Math.floor(next() * limit);
  return {
    next, int,
    pick: (items) => { if (!items.length) throw new Error("Nothing to pick from"); return items[int(items.length)]; },
    shuffle: (items) => { const copy = [...items]; for (let index = copy.length - 1; index > 0; index -= 1) { const other = int(index + 1); [copy[index], copy[other]] = [copy[other], copy[index]]; } return copy; },
  };
}
