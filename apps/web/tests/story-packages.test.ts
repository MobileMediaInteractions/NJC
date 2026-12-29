import assert from "node:assert/strict";
import test from "node:test";
import { packageSlug, storyPackageInput } from "../src/lib/story-package-input";
import { studioEnvironmentForPathname, studioHubsForEnvironment, studioNavigationHubs } from "../src/lib/studio-navigation";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const base = { title: "River plan", slug: "river-plan", status: "published" as const };

test("a published package needs at least two different pieces", () => {
  const one = { kind: "story" as const, id: id(1) };
  assert.equal(storyPackageInput.safeParse({ ...base, items: [one] }).success, false);
  assert.equal(storyPackageInput.safeParse({ ...base, items: [one, one] }).success, false);
  assert.equal(storyPackageInput.safeParse({ ...base, items: [one, { kind: "live", id: id(1) }] }).success, true);
  assert.equal(storyPackageInput.safeParse({ ...base, status: "draft", items: [] }).success, true);
});

test("package addresses are safe path segments", () => {
  assert.equal(packageSlug("  Côte & River: what’s next?  "), "cote-river-what-s-next");
  for (const slug of ["../studio", "a b", "-a", "a--b", ""]) assert.equal(storyPackageInput.safeParse({ ...base, slug, items: [] }).success, false, slug);
});

test("NJC+ Studio and the newsroom never share navigation", () => {
  assert.equal(studioEnvironmentForPathname("/njc-plus/content"), "plus");
  assert.equal(studioEnvironmentForPathname("/studio/njc-plus"), "plus");
  assert.equal(studioEnvironmentForPathname("/studio/stories"), "newsroom");
  const hubs = [...studioNavigationHubs];
  assert.deepEqual(studioHubsForEnvironment(hubs, "plus").map((hub) => hub.id), ["njc-plus"]);
  assert.equal(studioHubsForEnvironment(hubs, "newsroom").some((hub) => hub.id === "njc-plus"), false);
});
