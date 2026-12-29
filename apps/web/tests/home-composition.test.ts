import assert from "node:assert/strict";
import test from "node:test";
import type { LiveCoverageEvent, Story } from "@harborline/contracts";
import { buildRun, composeHome, runDayLabel } from "../src/lib/home-composition";
import { defaultV3Presentation } from "../src/lib/site-settings";

const now = new Date("2026-12-28T18:00:00Z");
const timeZone = "America/New_York";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function story(n: number, hoursAgo: number, extra: Partial<Story> = {}): Story {
  return {
    id: id(n), slug: `s-${n}`, headline: `Story ${n}`, dek: "", body: [], category: n % 2 ? "middlesex" : "sports", categoryLabel: n % 2 ? "Middlesex County" : "Sports",
    location: "Edison", publishedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(), readingMinutes: 2, image: `/photo-${n}.jpg`, imageAlt: "",
    author: { id: "a", name: "A", role: "Reporter", initials: "A" }, tags: [], status: "published", ...extra,
  } as Story;
}
const home = () => defaultV3Presentation().home;
const compose = (latest: Story[], patch: Partial<ReturnType<typeof home>> = {}, rest: { requested?: Story[]; liveEvent?: LiveCoverageEvent } = {}) =>
  composeHome({ latest, home: { ...home(), ...patch }, timeZone, now, ...rest });

test("an empty newsroom yields an explicit empty composition", () => {
  const result = compose([]);
  assert.equal(result.arrangement, "empty");
  assert.equal(result.lead, null);
});

test("a small archive keeps one lead and never pads itself with section bands", () => {
  const result = compose([1, 2, 3, 4, 5].map((n) => story(n, n * 700)));
  assert.equal(result.arrangement, "single");
  assert.equal(result.lead?.story.id, id(1));
  assert.equal(result.sections.length, 0);
  const shown = [result.lead!.story, ...result.beside, ...result.run.flatMap((day) => day.stories)].map((item) => item.id);
  assert.equal(shown.length, 5);
  assert.equal(new Set(shown).size, 5);
});

test("scheduled leads outrank breaking news, which outranks an editor pick", () => {
  const latest = [story(1, 1), story(2, 2, { isBreaking: true }), story(3, 3)];
  const scheduled = { id: "x", label: "Special report", storyId: id(9), arrangement: "cinematic" as const, startsAt: "2026-12-28T17:00:00Z", endsAt: "2026-12-28T19:00:00Z" };
  assert.equal(compose(latest, { leadStoryId: id(3) }).lead?.source, "breaking");
  assert.equal(compose([latest[0]!, latest[2]!], { leadStoryId: id(3) }).lead?.source, "editor");
  const special = compose(latest, { scheduledLeads: [scheduled] }, { requested: [story(9, 900)] });
  assert.equal(special.lead?.story.id, id(9));
  assert.equal(special.arrangement, "cinematic");
  assert.equal(compose(latest, { scheduledLeads: [{ ...scheduled, endsAt: "2026-12-28T17:30:00Z" }] }).lead?.source, "breaking");
});

test("a lead that is unpublished or missing falls back without breaking the page", () => {
  assert.equal(compose([story(1, 1)], { leadStoryId: id(77), pinnedStoryIds: [id(78)] }).lead?.story.id, id(1));
});

test("breaking status stops outranking editors after twelve hours", () => {
  const result = compose([story(1, 1), story(2, 13, { isBreaking: true })], { leadStoryId: id(1) });
  assert.equal(result.lead?.source, "editor");
});

test("stories without photography never get a cinematic frame", () => {
  const bare = story(1, 1, { image: "/assets/editorial/v1/garden-state-engraving.png" });
  assert.equal(compose([bare], { arrangement: "cinematic" }).arrangement, "single");
});

test("the run groups by publication day in the newsroom's time zone", () => {
  const late = story(1, 0, { publishedAt: "2026-12-28T04:30:00Z" });
  assert.deepEqual(buildRun([story(2, 1), late], timeZone, now).map((day) => day.label), ["Today", "Yesterday"]);
  assert.equal(runDayLabel("2025-07-04T16:00:00Z", timeZone, now), "July 4, 2025");
});

test("live takeover needs an active event and the newsroom switch", () => {
  const event = { status: "live" } as LiveCoverageEvent;
  assert.ok(compose([story(1, 1)], {}, { liveEvent: event }).liveTakeover);
  assert.equal(compose([story(1, 1)], { liveTakeover: false }, { liveEvent: event }).liveTakeover, null);
  assert.equal(compose([story(1, 1)], {}, { liveEvent: { ...event, status: "scheduled" } }).liveTakeover, null);
});
