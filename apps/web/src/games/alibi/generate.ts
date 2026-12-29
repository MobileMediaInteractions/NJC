import { createRandom, type Random } from "../random";
import { conflicts, exhibitsAgree, proofsFor, travelMinutes, type AlibiAnswer, type AlibiCase, type Exhibit, type Statement, type TownMap } from "./engine";
import { frames, givenNames, roles, townNames } from "./stories";

export const ALIBI_GENERATOR = 1;
export type AlibiDifficulty = "gentle" | "steady" | "tricky";
export type Structure = "journey" | "tag" | "closed" | "delivery";
const rulesFor: Record<AlibiDifficulty, { people: number; exhibits: number; structures: Structure[] }> = {
  gentle: { people: 4, exhibits: 5, structures: ["closed", "delivery", "journey"] },
  steady: { people: 5, exhibits: 7, structures: ["journey", "tag", "delivery", "closed"] },
  tricky: { people: 6, exhibits: 9, structures: ["tag", "journey", "tag"] },
};
const layouts = [
  [[12, 22], [50, 12], [88, 26], [24, 68], [58, 54], [86, 82]],
  [[14, 50], [42, 18], [44, 80], [70, 48], [92, 16], [90, 84]],
  [[10, 16], [38, 40], [12, 80], [66, 18], [66, 72], [92, 46]],
];
const joins = [[[0, 1], [1, 2], [0, 3], [3, 4], [1, 4], [4, 5]], [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]], [[0, 1], [1, 2], [1, 3], [1, 4], [3, 5], [4, 5]]];

function town(random: Random): TownMap {
  const layout = random.int(layouts.length), names = random.shuffle(townNames).slice(0, 6);
  return { places: names.map((name, index) => ({ id: `p${index + 1}`, name, x: layouts[layout][index][0], y: layouts[layout][index][1] })), links: joins[layout].map(([a, b]) => ({ a: `p${a + 1}`, b: `p${b + 1}`, minutes: 5 + random.int(4) * 5 })) };
}
type Stay = { place: string; from: number; to: number };
/** What somebody really did that afternoon: stays in places with honest travel between them. */
function day(random: Random, map: TownMap, start: number): Stay[] {
  const stays: Stay[] = []; let at = start + random.int(4) * 5, place = random.pick(map.places).id;
  for (let index = 0; index < 4; index += 1) {
    const to = at + 25 + random.int(6) * 5; stays.push({ place, from: at, to });
    const next = random.pick(map.places.filter((other) => other.id !== place)).id;
    at = to + travelMinutes(map, place, next) + random.int(3) * 5; place = next;
  }
  return stays;
}
const during = (random: Random, stay: Stay) => stay.from + 5 * random.int(Math.floor((stay.to - stay.from) / 5) + 1);

export function generateAlibi(seed: string, difficulty: AlibiDifficulty, onReject?: (reason: string) => void): { game: AlibiCase; answer: AlibiAnswer; structure: Structure } | null {
  const random = createRandom(`alibi/${ALIBI_GENERATOR}/${difficulty}/${seed}`), rule = rulesFor[difficulty];
  const frame = random.pick(frames), structure = random.pick(rule.structures);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const map = town(random), start = 12 * 60 + random.int(5) * 30;
    const people = random.shuffle(givenNames).slice(0, rule.people).map((name, index) => ({ id: `w${index + 1}`, name, role: "" }));
    const jobs = random.shuffle(roles); people.forEach((person, index) => { person.role = jobs[index]; });
    const days = new Map(people.map((person) => [person.id, day(random, map, start)]));
    const speaker = random.pick(people), tags = random.shuffle(Array.from({ length: 80 }, (_, index) => String(index + 11)));
    const exhibits: Exhibit[] = []; let count = 0;
    const id = () => `e${(count += 1)}`;
    const statements: Statement[] = people.map((person) => { const stay = random.pick(days.get(person.id)!.slice(1, 3)); return { id: `s-${person.id}`, person: person.id, place: stay.place, time: during(random, stay) }; });
    const claim = statements.find((statement) => statement.person === speaker.id)!, truth = days.get(speaker.id)!;
    const goods = random.shuffle(frame.goods);

    // Make one statement false in the way this structure calls for.
    if (structure === "journey" || structure === "tag") {
      const stay = random.pick(truth.slice(1, 3)), time = during(random, stay);
      const wrong = map.places.filter((place) => { const needed = travelMinutes(map, stay.place, place.id); return needed >= 15; });
      if (!wrong.length) { onReject?.("map"); continue; }
      claim.place = random.pick(wrong).id;
      claim.time = time + (random.int(2) ? 1 : -1) * 5 * random.int(Math.max(1, Math.floor(travelMinutes(map, stay.place, claim.place) / 5) - 1));
      if (structure === "journey") exhibits.push(random.int(2) ? { id: id(), kind: "ticket", person: speaker.id, place: stay.place, time } : { id: id(), kind: "receipt", person: speaker.id, place: stay.place, time, goods: goods[0] });
      else exhibits.push({ id: id(), kind: "register", person: speaker.id, tag: tags[0] }, { id: id(), kind: "log", tag: tags[0], place: stay.place, time });
    } else if (structure === "closed") {
      const from = claim.time - 5 * (1 + random.int(4));
      exhibits.push({ id: id(), kind: "notice", place: claim.place, from, to: claim.time + 15 + 5 * random.int(5), reason: random.pick(frame.closures) });
    } else {
      claim.item = frame.delivery; exhibits.push({ id: id(), kind: "delivery", item: frame.delivery, place: claim.place, time: claim.time + 10 + 5 * random.int(6) });
    }

    // Honest records for everybody, including the other kinds, so no kind of exhibit gives the answer away.
    const others = random.shuffle(people.filter((person) => person.id !== speaker.id));
    let filler = 0;
    while (exhibits.length < rule.exhibits && filler < 40) {
      const person = filler % 4 === 3 ? speaker : others[filler % others.length], stay = random.pick(days.get(person.id)!), time = during(random, stay); filler += 1;
      const kind = random.pick(["ticket", "receipt", "log", "notice", "delivery"] as const);
      const total = (name: Exhibit["kind"]) => exhibits.filter((exhibit) => exhibit.kind === name).length;
      if (kind === "ticket" || kind === "receipt") { if (total(kind) < 3) exhibits.push(kind === "ticket" ? { id: id(), kind, person: person.id, place: stay.place, time } : { id: id(), kind, person: person.id, place: stay.place, time, goods: goods[total("receipt") % goods.length] }); }
      else if (kind === "log" && exhibits.length + 2 <= rule.exhibits && !exhibits.some((exhibit) => exhibit.kind === "register" && exhibit.person === person.id)) { const tag = tags[10 + filler]; exhibits.push({ id: id(), kind: "register", person: person.id, tag }, { id: id(), kind: "log", tag, place: stay.place, time }); }
      else if (kind === "notice" && total("notice") < 2) { const place = random.pick(map.places).id, from = start + 15 * random.int(14); if (!exhibits.some((exhibit) => exhibit.kind === "notice" && exhibit.place === place)) exhibits.push({ id: id(), kind: "notice", place, from, to: from + 30, reason: random.pick(frame.closures) }); }
      else if (kind === "delivery" && !total("delivery")) { const teller = statements.find((statement) => statement.person !== speaker.id)!; teller.item = frame.delivery; exhibits.push({ id: id(), kind: "delivery", item: frame.delivery, place: teller.place, time: teller.time - 10 - 5 * random.int(6) }); }
    }
    // Shuffle, then number again, so neither the order nor the ids point at the answer.
    const order = random.shuffle(exhibits).map((exhibit, index) => ({ ...exhibit, id: `e${index + 1}` })), said = random.shuffle(statements).map((statement, index) => ({ ...statement, id: `s${index + 1}` }));
    const game: AlibiCase = { title: frame.title, intro: frame.intro, people: random.shuffle(people), map, statements: said, exhibits: order };
    if (order.length !== rule.exhibits) { onReject?.("count"); continue; }
    if (!exhibitsAgree(game)) { onReject?.("exhibits"); continue; }
    const false_ = said.filter((statement) => conflicts(map, statement, order).length);
    if (false_.length !== 1 || false_[0].person !== speaker.id) { onReject?.("unique"); continue; }
    const proofs = proofsFor(game, false_[0]), size = Math.min(...proofs.map((proof) => proof.length));
    if (size !== (structure === "tag" ? 2 : 1) || proofs.length > 2) { onReject?.("proof"); continue; }
    // Each statement should need checking: an exhibit must touch its speaker, its place or its item.
    const touched = said.filter((statement) => order.some((exhibit) => "person" in exhibit && exhibit.person === statement.person || "place" in exhibit && exhibit.place === statement.place)).length;
    if (touched < said.length - 1) { onReject?.("untouched"); continue; }
    // Being named most often should not be a clue. Some cases keep it, so its absence is not one either.
    const named = (person: string) => order.filter((exhibit) => "person" in exhibit && exhibit.person === person).length;
    if (people.every((person) => person.id === speaker.id || named(person.id) < named(speaker.id)) && random.next() < 0.6) { onReject?.("named"); continue; }
    return { game, answer: { statement: false_[0].id, proofs, ending: frame.ending.replaceAll("{name}", speaker.name) }, structure };
  }
  return null;
}
