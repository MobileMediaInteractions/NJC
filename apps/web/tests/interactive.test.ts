import assert from "node:assert/strict";
import { test } from "node:test";
import { njcPlusChildFlags, njcPlusInvitedBetaFeatures } from "../src/lib/feature-flags";
import { checkSave, exclusivityOver, gameFile, readPass, writePass } from "../src/lib/interactive/pass";
import { premiumContentInput, premiumKindFormat, premiumKindLabel } from "../src/lib/njc-plus-contract";

const pass = { content: "c", game: "last-call-prologue", user: "u", until: 2_000 };
test("a pass opens only while it is fresh, whole and signed by us", () => {
  const written = writePass(pass, "secret");
  assert.deepEqual(readPass(written, "secret", 1_000), pass);
  assert.equal(readPass(written, "secret", 2_000), null);
  assert.equal(readPass(written, "another secret", 1_000), null);
  const [, mark] = written.split("."), forged = Buffer.from(JSON.stringify({ ...pass, until: 9e15 })).toString("base64url");
  for (const bad of [undefined, "", "x", `${forged}.${mark}`, `${written}.x`, written.slice(0, -2)]) assert.equal(readPass(bad, "secret", 1_000), null);
});
test("only plain file names inside a build can be asked for", () => {
  assert.deepEqual(gameFile(["ab12", "art", "house.glb"]), { path: "ab12/art/house.glb", type: "model/gltf-binary" });
  for (const bad of [["house.glb"], ["..", "x.js"], ["a", "..", "x.js"], ["a", "x..js"], ["a", ".env.json"], ["a", "b/../../x.js"], ["a", "x.html"], ["a", "x.ts"], ["a", "x"], ["a", ""], ["a", "%2e%2e", "x.js"]]) assert.equal(gameFile(bad), null, bad.join("/"));
});
test("a save must say which version it is", () => {
  assert.deepEqual(checkSave({ format: 2, seconds: 61.4, finished: true }), { format: 2, seconds: 61, finished: true });
  for (const bad of [null, [], "x", {}, { format: 0 }, { format: "2" }]) assert.equal(checkSave(bad), null);
});
test("interactive films stay closed until their own switch is on, for invited testers too", () => {
  assert.ok((njcPlusChildFlags as readonly string[]).includes("njc_plus_interactive"));
  assert.ok(!(njcPlusInvitedBetaFeatures as readonly string[]).includes("njc_plus_interactive"));
});
test("a page cannot be published before it has a game", () => {
  const draft = { kind: "interactive", slug: "a-game", title: "A game", status: "published" };
  assert.equal(premiumContentInput.safeParse(draft).success, false);
  assert.equal(premiumContentInput.safeParse({ ...draft, presentation: { experienceId: "last-call-prologue" } }).success, true);
  assert.equal(premiumContentInput.safeParse({ ...draft, presentation: { experienceId: "something-else" } }).success, false);
  assert.equal(premiumKindFormat("interactive"), "interactive"); assert.equal(premiumKindLabel("interactive"), "Interactive film");
});
test("a members-first title opens to signed-in accounts only when its date has passed", () => {
  const title = { paywallPolicy: "njc_plus", presentation: { exclusiveUntil: "2027-06-01T04:00:00.000Z" } }, day = Date.parse(title.presentation.exclusiveUntil);
  assert.equal(exclusivityOver(title, day - 1), false); assert.equal(exclusivityOver(title, day), true);
  assert.equal(exclusivityOver({ paywallPolicy: "njc_plus", presentation: { exclusiveUntil: null } }, day), false); assert.equal(exclusivityOver({ paywallPolicy: "njc_plus" }, day), false);
  assert.equal(exclusivityOver({ ...title, paywallPolicy: "specific_tier" }, day), false, "a chosen tier or a purchase is never opened by a date");
});
