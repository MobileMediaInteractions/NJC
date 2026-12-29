import assert from "node:assert/strict";
import test from "node:test";
import { premiumContentKinds } from "../src/lib/njc-plus-contract";
import { chooseIntro, introSlotForKind, introStill } from "../src/lib/njc-plus-intros";

test("each kind of original has one opener", () => {
  assert.equal(introSlotForKind("film"), "films"); assert.equal(introSlotForKind("documentary"), "films");
  assert.equal(introSlotForKind("investigation"), "news"); assert.equal(introSlotForKind("episode"), "njc_plus");
  for (const kind of premiumContentKinds) assert.ok(introSlotForKind(kind));
});
test("a place without its own opener uses the NJC+ one, never another place's", () => {
  const plus = { slot: "njc_plus" }, films = { slot: "films" };
  assert.equal(chooseIntro([plus, films], "film"), films); assert.equal(chooseIntro([plus], "film"), plus);
  assert.equal(chooseIntro([films], "episode"), null); assert.equal(chooseIntro([], "film"), null);
});
test("only our own openers have a still", () => {
  assert.equal(introStill("https://cdn.thejerseycourier.com/assets/idents/v1/njc-plus.mp4"), "https://cdn.thejerseycourier.com/assets/idents/v1/njc-plus.jpg");
  assert.equal(introStill("https://example.com/uploads/opener.mp4"), undefined);
});
test("a special report opens as one, whatever kind of title it is", () => {
  const plus = { slot: "njc_plus" }, news = { slot: "news" }, special = { slot: "special" };
  assert.equal(introSlotForKind("breaking"), "special"); assert.equal(introSlotForKind("documentary", true), "special"); assert.equal(introSlotForKind("investigation", false), "news");
  assert.equal(chooseIntro([plus, news, special], "investigation", true), special);
  assert.equal(chooseIntro([plus, news], "investigation", true), news); assert.equal(chooseIntro([plus], "breaking"), plus);
  assert.equal(chooseIntro([plus, news, special], "investigation"), news);
});
