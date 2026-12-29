import assert from "node:assert/strict";
import test from "node:test";
import { plusHomeArrangement, plusHomeFingerprint, plusHomeModuleKind, plusHomeRunning } from "../src/lib/njc-plus-home-modules";
import { premiumPublishProblems, premiumContentInput } from "../src/lib/njc-plus-contract";

const part = { id: "6f1c2c1e-3a3b-4a55-9d0f-0a1b2c3d4e5f", moduleType: "lead" };

test("module names from earlier Studio versions still load", () => {
  assert.equal(plusHomeModuleKind("live_now"), "lead");
  assert.equal(plusHomeModuleKind("continue_listening"), "continue_watching");
  assert.equal(plusHomeModuleKind("most_watched"), "editors_picks");
  assert.equal(plusHomeModuleKind("upcoming"), "upcoming");
});

test("a part cannot end before it starts", () => {
  assert.equal(plusHomeArrangement.safeParse([{ ...part, startsAt: "2030-01-02T00:00:00Z", endsAt: "2030-01-01T00:00:00Z" }]).success, false);
  assert.equal(plusHomeArrangement.safeParse([{ ...part, startsAt: "2030-01-01T00:00:00Z", endsAt: "2030-01-02T00:00:00Z" }]).success, true);
});

test("only parts that are on and in their time window run", () => {
  const module = { enabled: true, startsAt: "2030-01-01T00:00:00Z", endsAt: "2030-01-02T00:00:00Z" };
  assert.equal(plusHomeRunning([module], new Date("2029-12-31T00:00:00Z")).length, 0);
  assert.equal(plusHomeRunning([module], new Date("2030-01-01T12:00:00Z")).length, 1);
  assert.equal(plusHomeRunning([module], new Date("2030-01-02T00:00:00Z")).length, 0);
  assert.equal(plusHomeRunning([{ ...module, enabled: false }], new Date("2030-01-01T12:00:00Z")).length, 0);
});

test("the fingerprint changes when a part is saved or removed", () => {
  const saved = { id: "a", updatedAt: new Date(1_000) };
  assert.notEqual(plusHomeFingerprint([saved]), plusHomeFingerprint([{ ...saved, updatedAt: new Date(2_000) }]));
  assert.notEqual(plusHomeFingerprint([saved]), plusHomeFingerprint([]));
});

test("private media can be saved as a draft but never published", () => {
  const mediaUrl = "/api/v1/studio/media/6f1c2c1e-3a3b-4a55-9d0f-0a1b2c3d4e5f/content";
  const title = { kind: "film", slug: "a-film", title: "A film", mediaUrl };
  assert.equal(premiumContentInput.safeParse(title).success, true);
  assert.equal(premiumContentInput.safeParse({ ...title, status: "published" }).success, false);
  assert.equal(premiumContentInput.safeParse({ ...title, mediaUrl: "/somewhere/else" }).success, false);
  assert.match(premiumPublishProblems({ kind: "film", body: [], summary: "", mediaUrl })[0]!.message, /private/);
});
