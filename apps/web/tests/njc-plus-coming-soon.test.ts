import assert from "node:assert/strict";
import test from "node:test";
import { isTrailerExtra, isUpcomingPremiumContent, premiumContentInput } from "../src/lib/njc-plus-contract";
import { composePlusHome } from "../src/lib/njc-plus-home";
import { plusArrival, plusCompanions, plusFacts, plusItem } from "../src/lib/njc-plus-item";
import { createAnalyser, settle, signalBands, signalSize } from "../src/lib/signal";
import { uploadProblem } from "../src/lib/studio-upload";
import { youtubeVideoId } from "../src/lib/youtube";

const now = new Date("2027-01-01T12:00:00Z");
const row = (over: object = {}) => ({ id: "f", kind: "film", status: "draft", slug: "f", title: "A film", summary: "", body: [], parentId: null, seasonNumber: null, episodeNumber: null, durationMs: null, imageUrl: null, imageAlt: null, mediaUrl: null, transcript: null, categories: [], tags: [], relatedIds: [], presentation: {}, isLive: false, isOriginal: true, isFeatured: false, isBreaking: false, announced: true, publishedAt: null, scheduledAt: null, availableFrom: null, availableUntil: null, archivedAt: null, ...over });
const upcoming = (over: object = {}) => plusItem(row(over) as never, [], true, now);

test("a title with nothing but a trailer can be saved and listed as coming soon", () => {
  assert.equal(premiumContentInput.safeParse({ kind: "film", slug: "a-film", title: "A film", announced: true, presentation: { trailerUrl: "https://example.com/t.mp4" } }).success, true);
  assert.equal(isUpcomingPremiumContent(row(), now), true);
});

test("coming soon ends at the release moment and never revives something archived", () => {
  const dated = row({ status: "published", availableFrom: new Date("2027-01-02T00:00:00Z") });
  assert.equal(isUpcomingPremiumContent(dated, now), true);
  assert.equal(isUpcomingPremiumContent(dated, new Date("2027-01-02T00:00:00Z")), false);
  assert.equal(isUpcomingPremiumContent(row({ status: "archived" }), now), false);
  assert.equal(isUpcomingPremiumContent(row({ announced: false }), now), false);
});

test("release wording states a date and New Jersey time, a chosen phrase, or coming soon", () => {
  assert.equal(plusFacts(upcoming()), "Film, coming soon");
  assert.equal(plusArrival(upcoming({ presentation: { releaseNote: "Arrives this spring" } })), "Arrives this spring");
  assert.match(plusArrival(upcoming({ availableFrom: new Date("2027-02-14T00:00:00Z") })), /^February 13, 2027 at 7:00\sPM EST$/);
  assert.equal(plusArrival(upcoming({ availableFrom: new Date("2027-02-14T05:00:00Z") })), "February 14, 2027");
  assert.equal(plusArrival(upcoming({ availableFrom: new Date("2026-12-01T00:00:00Z") })), "Coming soon");
});

test("a coming soon title with a trailer opens the home page when nothing else is out", () => {
  const item = upcoming({ mediaUrl: "https://example.com/film.mp4", mediaMimeType: "video/mp4", presentation: { trailerUrl: "https://example.com/t.mp4" } });
  const home = composePlusHome({ catalog: { all: [], titles: [], byId: new Map(), childrenOf: () => [], companionsOf: () => ({ to: [], pieces: [] }) }, modules: [], progress: new Map(), comingSoon: [item] });
  assert.deepEqual(home.stations.map((entry) => entry.id), ["f"]);
  assert.deepEqual(home.bands, []);
  assert.doesNotMatch(JSON.stringify(item), /film\.mp4/);
});

test("trailers and teasers are trailers; other promotion is not", () => {
  assert.deepEqual(["trailer", "teaser", "clip", "promo", null].map(isTrailerExtra), [true, true, false, false, false]);
});

test("YouTube addresses are recognised and look-alikes are not", () => {
  for (const address of ["https://youtu.be/dQw4w9WgXcQ?si=x", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://m.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]) assert.equal(youtubeVideoId(address), "dQw4w9WgXcQ");
  for (const address of ["https://youtube.com.example.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "https://youtu.be/short", "https://example.com/a.mp4", "", null]) assert.equal(youtubeVideoId(address), null);
});

test("files over the limit are refused before anything is sent", () => {
  assert.equal(uploadProblem({ size: 30 * 1024 ** 2 }, "public"), null);
  assert.match(uploadProblem({ size: 11 * 1024 ** 3 }, "private")!, /11 GB.*up to 2 GB/);
  assert.match(uploadProblem({ size: 600 * 1024 ** 2 }, "public")!, /up to 500 MB/);
});

test("the listening visual hears pitch in the right place and silence as nothing", () => {
  const rate = 48_000, measure = createAnalyser(rate);
  const tone = (frequency: number) => Float32Array.from({ length: signalSize }, (_, index) => 0.5 * Math.sin((2 * Math.PI * frequency * index) / rate));
  const loudest = (frequency: number) => { const levels = [...measure(tone(frequency))]; return levels.indexOf(Math.max(...levels)); };
  const place = (frequency: number) => Math.floor(signalBands * Math.log(frequency / 45) / Math.log(11_000 / 45));
  for (const frequency of [440, 1_000, 4_000]) assert.ok(Math.abs(loudest(frequency) - place(frequency)) <= 1, `${frequency} Hz`);
  assert.ok(measure(new Float32Array(signalSize)).every((level) => level === 0));
  assert.ok(settle(0, 1, 0.016) > 1 - settle(1, 0, 0.016), "levels rise faster than they fall");
});

test("a companion piece links both ways and never names a hidden title", () => {
  const film = upcoming({ id: "film" });
  const score = plusItem(row({ id: "score", kind: "audio", presentation: { companionToIds: ["film", "hidden", "score"] } }) as never, [], false, now);
  assert.deepEqual(plusCompanions(score, [film, score]).to.map((item) => item.id), ["film"]);
  assert.deepEqual(plusCompanions(film, [film, score]).pieces.map((item) => item.id), ["score"]);
  assert.deepEqual(plusCompanions(score, [score]), { to: [], pieces: [] });
});

test("a hover preview comes from a chosen clip or an open trailer, never the programme", () => {
  const clip = (over: object = {}) => row({ id: "c", kind: "clip", paywallPolicy: "free", mediaMimeType: "video/mp4", mediaUrl: "https://example.com/t.mp4", presentation: { extraType: "trailer" }, ...over }) as never;
  const film = (over: object = {}, ...children: never[]) => plusItem(row({ mediaUrl: "https://example.com/film.mp4", mediaMimeType: "video/mp4", paywallPolicy: "free", ...over }) as never, children, false, now).preview;
  assert.equal(film(), null);
  assert.equal(film({}, clip()), "https://example.com/t.mp4");
  assert.equal(film({ presentation: { previewUrl: "https://example.com/p.mp4" } }, clip()), "https://example.com/p.mp4");
  assert.equal(film({}, clip({ paywallPolicy: "njc_plus" })), null);
  assert.equal(film({}, clip({ mediaUrl: "https://youtu.be/aqz-KE-bpKQ" })), null);
});
