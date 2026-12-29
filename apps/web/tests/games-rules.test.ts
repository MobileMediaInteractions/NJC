import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { addDays, dayForNumber, editionDay, FIRST_EDITION_DATE, isDay, nextEditionAt, numberForDay } from "../src/games/calendar";
import { perfect, streak, type GameScore } from "../src/games/score";
import { challengeText, resultText } from "../src/games/share-text";
import { levelFor, payFor, rewardDefaults, rewardSettingsSchema } from "../src/lib/games/reward-rules";
import { shareTargets } from "../src/lib/share/targets";

test("a day ends at midnight in New Jersey, through both clock changes", () => {
  assert.equal(editionDay(new Date("2027-01-10T04:59:59Z")), "2027-01-09"); assert.equal(editionDay(new Date("2027-01-10T05:00:00Z")), "2027-01-10");
  assert.equal(editionDay(new Date("2027-07-10T03:59:59Z")), "2027-07-09"); assert.equal(editionDay(new Date("2027-07-10T04:00:00Z")), "2027-07-10");
  // 23 hours on March 14, 2027, and 25 hours on November 7, 2027.
  assert.equal(nextEditionAt(new Date("2027-03-14T05:00:00Z")).toISOString(), "2027-03-15T04:00:00.000Z"); assert.equal(nextEditionAt(new Date("2027-11-07T04:00:00Z")).toISOString(), "2027-11-08T05:00:00.000Z");
});
test("numbers and dates agree both ways for ten years", () => { assert.equal(numberForDay(FIRST_EDITION_DATE), 1); for (let number = 1; number < 3_700; number += 1) assert.equal(numberForDay(dayForNumber(number)), number); assert.equal(isDay("2027-02-29"), false); assert.equal(isDay("2028-02-29"), true); });
test("streaks survive an unplayed today and a withdrawn puzzle, and nothing else", () => {
  const back = (day: string) => addDays(day, -1), run = (days: string[], excused: string[] = []) => streak(days, "2027-01-10", back, new Set(excused));
  assert.deepEqual(run(["2027-01-08", "2027-01-09"]), { current: 2, best: 2 }); assert.deepEqual(run(["2027-01-07", "2027-01-08"]), { current: 0, best: 2 });
  assert.equal(run(["2027-01-07", "2027-01-09", "2027-01-10"], ["2027-01-08"]).current, 3); assert.equal(run([]).current, 0);
});
const scores: GameScore[] = [{ game: "overprint", solved: true, moves: 9, par: 7, hints: 0 }, { game: "misprint", solved: true, moves: 5, par: 5, hints: 1, strokes: [0, 1, 2, 0] }, { game: "alibi", solved: true, attempts: 1, examined: 4, hints: 0 }, { game: "alibi", solved: false, attempts: 3, examined: 2, hints: 0 }];
test("shared text gives a result and no answer, and hints are always admitted", () => {
  for (const score of scores) { const text = resultText({ game: score.game, number: 12, title: null }, score); assert.match(text, /#12/); assert.ok(text.length < 160); assert.match(text, score.hints ? /1 hint/ : /no hints/); assert.doesNotMatch(text, /🟩|🟨|⬛|⬜|\d\/6/u); }
  assert.doesNotMatch(challengeText({ game: "alibi", number: 12, title: null }), /closed|tries|moves|swaps/i);
});
test("a hint always rules out a perfect result", () => { assert.equal(perfect({ game: "overprint", solved: true, moves: 7, par: 7, hints: 0 }), true); assert.equal(perfect({ game: "overprint", solved: true, moves: 7, par: 7, hints: 1 }), false); });
test("bonus days change pay only on their own days", () => {
  const settings = { ...rewardDefaults, bonus: { active: true, name: "Weekend", percent: 100, from: "2027-01-02", to: "2027-01-03" } }, base = rewardDefaults.rules["game.finished"];
  assert.equal(payFor(settings, "game.finished", "2027-01-02").picas, base.picas * 2); assert.equal(payFor(settings, "game.finished", "2027-01-04").picas, base.picas); assert.equal(payFor({ ...settings, bonus: { ...settings.bonus, active: false } }, "game.finished", "2027-01-02").picas, base.picas);
});
test("rewards start with NJC+ conversion off, and nothing pays for opening pages or posting", () => { assert.equal(rewardDefaults.conversion.active, false); assert.equal(rewardSettingsSchema.safeParse(rewardDefaults).success, true); assert.equal(Object.keys(rewardDefaults.rules).some((event) => /share|post|view|visit|invite|play_start/.test(event)), false); assert.equal(levelFor(0, 100).level, 1); });
test("sharing links open composers over https and keep awkward text whole", () => {
  const content = { url: "https://news.example/games/alibi/12", title: "A & B", text: "“Quotes” & 100% #12 ▣" };
  for (const target of shareTargets) { const href = target.href(content); assert.match(href, /^(?:https:\/\/|mailto:\?)/); assert.ok(decodeURIComponent(href.replace(/\+/g, " ")).includes(content.url)); if (target.carries === "text and link" && target.id !== "reddit") assert.ok(decodeURIComponent(href.replace(/\+/g, " ")).includes(content.text), target.id); }
});
test("the exported art matches the drawings", () => { assert.match(execFileSync(process.execPath, ["--import", "tsx", "scripts/export-games-art.ts", "--check"], { cwd: new URL("..", import.meta.url).pathname }).toString(), /match/); });
