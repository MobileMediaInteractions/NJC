import assert from "node:assert/strict";
import test from "node:test";
import { conflicts, judge, travelMinutes } from "../src/games/alibi/engine";
import { generateAlibi } from "../src/games/alibi/generate";
import { changesType, misprintPar, replayMisprint, strokes, swap, type MisprintMove } from "../src/games/misprint/engine";
import { generateMisprint } from "../src/games/misprint/generate";
import { vocabulary } from "../src/games/misprint/vocabulary";
import { applyMove, inkLayers, isPrinted, moveKinds, replay, turned, type OverprintPuzzle, type Placement } from "../src/games/overprint/engine";
import { generateOverprint } from "../src/games/overprint/generate";
import { solveOverprint } from "../src/games/overprint/solve";

const levels = ["gentle", "steady", "tricky"] as const;
const seeds = Array.from({ length: 25 }, (_, index) => `test-${index}`);

test("Overprint: the same seed prints the same puzzle and its route really solves it", () => {
  for (const level of levels) for (const seed of seeds.slice(0, 12)) {
    const puzzle = generateOverprint(seed, level);
    assert.ok(puzzle, `${level} ${seed}`);
    assert.deepEqual(generateOverprint(seed, level), puzzle);
    assert.equal(isPrinted(puzzle, puzzle.start), false);
    const { best } = solveOverprint(puzzle), end = replay(puzzle, best!.path);
    assert.equal(best!.path.length, puzzle.par);
    assert.equal(isPrinted(puzzle, end!), true);
  }
});

test("Overprint: par agrees with a separate search over whole boards", () => {
  // Breadth-first over all three plates together, sharing none of the solver's shortcuts.
  const small: OverprintPuzzle = { size: 4, marks: [], par: 0, plates: [[[0, 0], [0, 1], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1]]], start: [{ row: 0, column: 0, turn: 0 }, { row: 0, column: 3, turn: 0 }, { row: 3, column: 0, turn: 0 }] };
  const target: Placement[] = [{ row: 1, column: 1, turn: 1 }, { row: 1, column: 1, turn: 0 }, { row: 2, column: 1, turn: 0 }];
  const layers = inkLayers(small, target); small.marks = layers.flatMap((count, index) => count === 2 ? [index] : []);
  assert.ok(layers.every((count) => count < 3) && small.marks.length > 0);
  let frontier = [small.start], depth = 0; const seen = new Set([JSON.stringify(small.start)]);
  while (!frontier.some((state) => isPrinted(small, state))) {
    const next: Placement[][] = [];
    for (const state of frontier) small.plates.forEach((plate, index) => moveKinds.forEach((kind) => { const moved = applyMove(plate, state[index], kind, 4); if (!moved) return; const board = state.map((placement, at) => at === index ? moved : placement), key = JSON.stringify(board.map(({ row, column, turn }) => [row, column, turn])); if (!seen.has(key)) { seen.add(key); next.push(board); } }));
    frontier = next; depth += 1; assert.ok(frontier.length, "no solution found");
  }
  assert.equal(solveOverprint(small).best!.moves, depth);
});

test("Overprint: four turns bring a plate home and a plate cannot leave the sheet", () => {
  const plate = [[0, 0], [1, 0], [1, 1]] as const;
  assert.deepEqual(turned(plate, 4), turned(plate, 0));
  assert.equal(applyMove(plate, { row: 0, column: 0, turn: 0 }, "up"), null);
  assert.equal(replay(generateOverprint("edge", "gentle")!, [{ plate: 7, kind: "up" }]), null);
});

test("Misprint: every board has a proven minimum and one set of words", () => {
  for (const level of levels) for (const seed of seeds) {
    const made = generateMisprint(seed, level);
    assert.ok(made, `${level} ${seed}`);
    assert.deepEqual(generateMisprint(seed, level), made);
    assert.equal(misprintPar(made.puzzle.start, made.answer), made.puzzle.par);
    assert.ok(made.puzzle.budget > made.puzzle.par);
    assert.doesNotMatch(JSON.stringify(made.puzzle), new RegExp(made.answer.filter((word) => !made.puzzle.start.includes(word)).join("|")));
  }
});

test("Misprint: a swap always changes exactly two lines, and the minimum matches a blind search", () => {
  const answer = ["VISIT", "MONEY", "ACTOR", "SHADE"]; let start = answer;
  for (const move of [{ column: 0, a: 0, b: 1 }, { column: 0, a: 1, b: 2 }, { column: 3, a: 0, b: 3 }]) start = swap(start, move);
  assert.equal(start.filter((line, row) => line !== swap(start, { column: 1, a: 0, b: 1 })[row]).length, 2);
  let frontier = [start], depth = 0; const seen = new Set([start.join()]);
  while (!frontier.some((lines) => lines.join() === answer.join())) {
    const next: string[][] = [];
    for (const lines of frontier) for (let column = 0; column < 5; column += 1) for (let a = 0; a < 4; a += 1) for (let b = a + 1; b < 4; b += 1) { const move = { column, a, b }; if (!changesType(lines, move)) continue; const moved = swap(lines, move); if (!seen.has(moved.join())) { seen.add(moved.join()); next.push(moved); } }
    frontier = next; depth += 1;
  }
  assert.equal(misprintPar(start, answer), depth);
});

test("Misprint: replay refuses swaps that change nothing, and strokes count finished lines", () => {
  const answer = ["VISIT", "MONEY", "ACTOR", "SHADE"], move: MisprintMove = { column: 0, a: 0, b: 1 }, start = swap(answer, move);
  assert.deepEqual(replayMisprint(start, [move]), answer);
  assert.deepEqual(strokes(start, answer, [move]), [2]);
  assert.equal(replayMisprint(["AAAAA", "ABBBB", "CCCCC", "DDDDD"], [{ column: 0, a: 0, b: 1 }]), null);
  assert.equal(replayMisprint(start, [{ column: 9, a: 0, b: 1 }]), null);
});

test("Misprint: the vocabulary is clean", () => {
  assert.equal(new Set(vocabulary.map((entry) => entry.word)).size, vocabulary.length);
  assert.equal(new Set(vocabulary.map((entry) => entry.clue)).size, vocabulary.length);
  for (const { word, clue } of vocabulary) { assert.match(word, /^[A-Z]{5}$/); assert.ok(clue.length > 2 && !clue.toUpperCase().includes(word), word); }
});

test("Alibi: exactly one statement is impossible and every valid proof is accepted", () => {
  for (const level of levels) for (const seed of seeds) {
    const made = generateAlibi(seed, level);
    assert.ok(made, `${level} ${seed}`);
    assert.deepEqual(generateAlibi(seed, level), made);
    const impossible = made.game.statements.filter((statement) => conflicts(made.game.map, statement, made.game.exhibits).length);
    assert.deepEqual(impossible.map((statement) => statement.id), [made.answer.statement]);
    for (const proof of made.answer.proofs) assert.deepEqual(judge(made.game, made.answer.statement, proof), { statement: true, evidence: true, extra: false });
    assert.equal(judge(made.game, made.answer.statement, []).evidence, false);
    // The public case never carries the ending, the proof or the name of the structure.
    assert.doesNotMatch(JSON.stringify(made.game), /ending|proofs|structure/);
  }
});

test("Alibi: travel times follow the shortest route, both ways", () => {
  const { map } = generateAlibi("map", "steady")!.game;
  for (const a of map.places) for (const b of map.places) { assert.equal(travelMinutes(map, a.id, b.id), travelMinutes(map, b.id, a.id)); assert.ok(Number.isFinite(travelMinutes(map, a.id, b.id))); }
});
