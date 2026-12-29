/*
 * Alibi. One statement cannot be true. Each exhibit says one plain thing, and the
 * checker below decides what follows from any set of them under the printed rules.
 */
export type Place = { id: string; name: string; x: number; y: number };
export type Link = { a: string; b: string; minutes: number };
export type TownMap = { places: Place[]; links: Link[] };
/** Minutes after midnight. */
export type Time = number;
export type Exhibit = { id: string } & (
  | { kind: "ticket"; person: string; place: string; time: Time }
  | { kind: "receipt"; person: string; place: string; time: Time; goods: string }
  | { kind: "register"; person: string; tag: string }
  | { kind: "log"; tag: string; place: string; time: Time }
  | { kind: "notice"; place: string; from: Time; to: Time; reason: string }
  | { kind: "delivery"; item: string; place: string; time: Time }
);
export type Statement = { id: string; person: string; place: string; time: Time; item?: string };
export type AlibiCase = {
  title: string; intro: string; people: Array<{ id: string; name: string; role: string }>;
  map: TownMap; statements: Statement[]; exhibits: Exhibit[];
};
export type AlibiAnswer = { statement: string; proofs: string[][]; ending: string };
export const rules = [
  "Trams are the only way between places. Nobody gets anywhere faster than the times on the map.",
  "Every exhibit is genuine. A tag is carried only by the person it was issued to.",
  "Nobody is inside a place while it is closed, and nothing can be used before it is delivered.",
] as const;

export function travelMinutes(map: TownMap, from: string, to: string): number {
  const distance = new Map(map.places.map((place) => [place.id, place.id === from ? 0 : Infinity]));
  for (let pass = 0; pass < map.places.length; pass += 1) for (const link of map.links) for (const [a, b] of [[link.a, link.b], [link.b, link.a]]) distance.set(b, Math.min(distance.get(b)!, distance.get(a)! + link.minutes));
  return distance.get(to) ?? Infinity;
}
/** Where the exhibits put a person, and which exhibits say so. */
function sightings(exhibits: readonly Exhibit[], person: string) {
  return exhibits.flatMap((exhibit): Array<{ place: string; time: Time; from: string[] }> => {
    if ((exhibit.kind === "ticket" || exhibit.kind === "receipt") && exhibit.person === person) return [{ place: exhibit.place, time: exhibit.time, from: [exhibit.id] }];
    if (exhibit.kind !== "log") return [];
    const register = exhibits.find((other) => other.kind === "register" && other.tag === exhibit.tag && other.person === person);
    return register ? [{ place: exhibit.place, time: exhibit.time, from: [exhibit.id, register.id] }] : [];
  });
}
export type Conflict = { kind: "journey" | "closed" | "delivery"; exhibits: string[]; needed?: number; had?: number };
/** Every separate way these exhibits rule a statement out. Empty means it could be true. */
export function conflicts(map: TownMap, statement: Statement, exhibits: readonly Exhibit[]): Conflict[] {
  const found: Conflict[] = [];
  for (const seen of sightings(exhibits, statement.person)) {
    const needed = travelMinutes(map, seen.place, statement.place), had = Math.abs(seen.time - statement.time);
    if (needed > had) found.push({ kind: "journey", exhibits: seen.from, needed, had });
  }
  for (const exhibit of exhibits) {
    if (exhibit.kind === "notice" && exhibit.place === statement.place && statement.time >= exhibit.from && statement.time < exhibit.to) found.push({ kind: "closed", exhibits: [exhibit.id] });
    if (exhibit.kind === "delivery" && statement.item === exhibit.item && statement.time < exhibit.time) found.push({ kind: "delivery", exhibits: [exhibit.id] });
  }
  return found;
}
/** The exhibits on their own must describe something possible. */
export function exhibitsAgree(game: Pick<AlibiCase, "map" | "exhibits" | "people">): boolean {
  return game.people.every((person) => { const seen = sightings(game.exhibits, person.id); return seen.every((a, index) => seen.slice(index + 1).every((b) => travelMinutes(game.map, a.place, b.place) <= Math.abs(a.time - b.time))); })
    && game.exhibits.every((exhibit) => exhibit.kind !== "ticket" && exhibit.kind !== "receipt" && exhibit.kind !== "log" || !game.exhibits.some((notice) => notice.kind === "notice" && notice.place === exhibit.place && exhibit.time >= notice.from && exhibit.time < notice.to));
}
/** Smallest sets of exhibits that rule a statement out. Any of them is a right answer. */
export function proofsFor(game: Pick<AlibiCase, "map" | "exhibits">, statement: Statement): string[][] {
  const sets = [...new Set(conflicts(game.map, statement, game.exhibits).map((conflict) => [...conflict.exhibits].sort().join("+")))].map((key) => key.split("+"));
  return sets.filter((set) => !sets.some((other) => other !== set && other.every((id) => set.includes(id))));
}
export type Verdict = { statement: boolean; evidence: boolean; extra: boolean };
/** Judged by the rules, not by comparing with a stored answer, so every valid proof counts. */
export function judge(game: AlibiCase, statementId: string, exhibitIds: readonly string[]): Verdict {
  const statement = game.statements.find((item) => item.id === statementId), chosen = game.exhibits.filter((item) => exhibitIds.includes(item.id));
  if (!statement) return { statement: false, evidence: false, extra: false };
  const proofs = conflicts(game.map, statement, chosen);
  return { statement: proofsFor(game, statement).length > 0, evidence: proofs.length > 0, extra: proofs.length > 0 && proofs.every((proof) => new Set(proof.exhibits).size < chosen.length) };
}
export function clockTime(time: Time) { const hour = Math.floor(time / 60), minute = time % 60; return `${((hour + 11) % 12) + 1}:${String(minute).padStart(2, "0")} ${hour < 12 ? "a.m." : "p.m."}`; }
