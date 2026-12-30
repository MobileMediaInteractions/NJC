import assert from "node:assert/strict";
import test from "node:test";
import { premiumContentInput, premiumPublishProblems } from "../src/lib/njc-plus-contract";
import { composePlusHome } from "../src/lib/njc-plus-home";
import { plusFacts, plusItem, type PlusItem } from "../src/lib/njc-plus-item";

const title = { kind: "film", status: "draft", slug: "a-film", title: "A film" };
const paths = (value: object) => { const result = premiumContentInput.safeParse(value); return result.success ? [] : result.error.issues.map((issue) => issue.path.join(".")); };

test("scheduling is held to the same checks as publishing", () => {
  assert.deepEqual(paths(title), []);
  assert.ok(paths({ ...title, status: "published" }).includes("mediaUrl"));
  assert.ok(paths({ ...title, status: "scheduled", scheduledAt: "2030-01-01T00:00:00Z" }).includes("mediaUrl"));
});

test("series and podcasts publish without media of their own", () => {
  for (const kind of ["show", "series", "miniseries", "podcast", "collection", "topic"]) assert.deepEqual(premiumPublishProblems({ kind, body: [], summary: "" }), []);
  assert.equal(premiumPublishProblems({ kind: "investigation", body: ["Text"], summary: "" }).length, 0);
  assert.equal(premiumPublishProblems({ kind: "investigation", body: [" "], summary: "" }).length, 1);
});

test("a title cannot take the address of an NJC+ page", () => {
  for (const slug of ["invite", "my-list", "search"]) assert.ok(paths({ ...title, slug }).includes("slug"));
});

const record = (id: string, over: object = {}) => plusItem({
  id, kind: "film", status: "published", slug: id, title: id, summary: "", body: ["secret body"], parentId: null, seasonNumber: null, episodeNumber: null, durationMs: null,
  imageUrl: null, imageAlt: null, mediaUrl: "https://media.example/secret.mp4", transcript: "secret words", categories: [], tags: [], relatedIds: [], presentation: {}, isLive: false,
  isOriginal: false, isFeatured: false, isBreaking: false, publishedAt: null, scheduledAt: null, availableFrom: null, availableUntil: null, ...over,
} as never);
const catalog = (titles: PlusItem[]) => ({ all: titles, titles, byId: new Map(titles.map((item) => [item.id, item])), childrenOf: () => [], companionsOf: () => ({ to: [], pieces: [] }) });

test("what reaches the browser never includes media, copy or transcripts", () => {
  assert.doesNotMatch(JSON.stringify(record("a")), /secret/);
});

test("the desk's programme leads, live titles come first, and an empty catalog stays empty", () => {
  const titles = [record("a"), record("b"), record("c", { isLive: true, kind: "live" })];
  const modules = [{ id: "m", moduleType: "lead", title: "", contentIds: ["b"] }];
  assert.deepEqual(composePlusHome({ catalog: catalog(titles), modules, progress: new Map(), comingSoon: [] }).stations.map((item) => item.id), ["c", "b"]);
  assert.deepEqual(composePlusHome({ catalog: catalog([]), modules, progress: new Map(), comingSoon: [] }), { stations: [], bands: [] });
});

test("facts only state what is recorded", () => {
  assert.equal(plusFacts(record("a")), "Film");
  assert.equal(plusFacts(record("a", { durationMs: 94 * 60_000 })), "Film, 1 hr 34 min");
});
