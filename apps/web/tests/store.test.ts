import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { storeGames } from "../src/lib/store/catalog";
import { freeWindow, standing, timeLeft } from "../src/lib/store/window";

const from = Date.UTC(2027, 0, 1, 5), week = 7 * 86_400_000, dates = { freeFrom: new Date(from).toISOString(), freeUntil: new Date(from + week).toISOString() };
test("a free week opens on its first moment and closes on its last", () => {
  assert.equal(freeWindow(dates, from - 1).state, "before"); assert.equal(freeWindow(dates, from).state, "open");
  assert.equal(freeWindow(dates, from + week - 1).state, "open"); assert.equal(freeWindow(dates, from + week).state, "over");
});
test("missing, broken or backwards dates never make a game free", () => {
  for (const bad of [null, undefined, {}, { freeFrom: dates.freeFrom }, { freeUntil: dates.freeUntil }, { freeFrom: "soon", freeUntil: dates.freeUntil }, { freeFrom: dates.freeUntil, freeUntil: dates.freeFrom }]) assert.equal(freeWindow(bad, from + 1).state, "none");
});
test("the countdown reads the way a person would", () => {
  assert.deepEqual(timeLeft(from + week, from), { days: 7, hours: 0, minutes: 0, seconds: 0, over: false });
  assert.deepEqual(timeLeft(from + 90_061_000, from), { days: 1, hours: 1, minutes: 1, seconds: 1, over: false });
  assert.equal(timeLeft(from, from - 1).seconds, 1); assert.equal(timeLeft(from, from + 5000).over, true);
});
test("who may do what", () => {
  const open = freeWindow(dates, from + 1), over = freeWindow(dates, from + week), before = freeWindow(dates, from - 1), who = (signedIn: boolean, member: boolean, owned: boolean) => ({ signedIn, member, owned });
  assert.equal(standing(who(false, false, false), open), "sign-in"); assert.equal(standing(who(true, false, false), open), "add"); assert.equal(standing(who(true, false, true), open), "play");
  assert.equal(standing(who(true, false, true), over), "members"); assert.equal(standing(who(true, true, true), over), "play"); assert.equal(standing(who(true, true, false), before), "add"); assert.equal(standing(who(true, false, false), before), "wait");
});
test("every picture the store names is there, and nothing it says gives her name or how the game was made", () => {
  for (const game of Object.values(storeGames)) { for (const src of [game.art.wide, game.art.tall, ...game.stills.map((still) => still.src)]) assert.ok(existsSync(`public${src}`), src); assert.doesNotMatch(JSON.stringify(game), /samantha|\bsam\b|\bAI\b|artificial/i); }
});
