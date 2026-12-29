import assert from "node:assert/strict";
import test from "node:test";
import { compactStoryPresentation, readStoryPresentation, storyPresentationSchema } from "../src/lib/story-presentation";
import { storyContentHash, type StoryPublicationMaterial } from "../src/lib/story-content-integrity";
import { isResumable, readMediaProgress, writeMediaProgress } from "../src/lib/media-progress";

const material: StoryPublicationMaterial = {
  headline: "H", dek: "D", body: ["B"], whyItMatters: null, categorySlug: "middlesex", categoryLabel: "Middlesex", location: "Edison",
  imageUrl: null, imageAlt: null, videoUrl: null, seoTitle: null, seoDescription: null, canonicalUrl: null, noIndex: false, publicBylineSnapshot: null,
};

test("an untouched layout stores nothing and keeps earlier approvals valid", () => {
  assert.equal(compactStoryPresentation(storyPresentationSchema.parse({ layout: "standard", gallery: [] })), null);
  assert.equal(storyContentHash(material), storyContentHash({ ...material, presentation: null }));
});

test("multimedia is approval material: changing it changes the hash", () => {
  const first = storyContentHash({ ...material, presentation: { layout: "explainer", keyPoints: ["A"] } });
  assert.notEqual(first, storyContentHash(material));
  assert.notEqual(first, storyContentHash({ ...material, presentation: { layout: "explainer", keyPoints: ["B"] } }));
});

test("photographs need descriptions and secure addresses", () => {
  assert.equal(storyPresentationSchema.safeParse({ layout: "photo", gallery: [{ url: "https://x.test/a.jpg", alt: "" }] }).success, false);
  assert.equal(storyPresentationSchema.safeParse({ gallery: [{ url: "http://x.test/a.jpg", alt: "A bridge" }] }).success, false);
  assert.equal(storyPresentationSchema.safeParse({ gallery: [{ url: "javascript:alert(1)", alt: "A bridge" }] }).success, false);
  assert.equal(storyPresentationSchema.safeParse({ layout: "photo" }).success, false);
});

test("a malformed stored record falls back to the classic treatment", () => {
  assert.equal(readStoryPresentation({ layout: "hologram" }), undefined);
  assert.equal(readStoryPresentation(null), undefined);
});

test("progress is resumable only when meaningful, and tampered entries are ignored", () => {
  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
  const entry = { id: "a", kind: "video" as const, title: "A", href: "/story/a", poster: null, positionMs: 60_000, durationMs: 120_000, updatedAt: 1 };
  writeMediaProgress(storage, entry);
  assert.equal(readMediaProgress(storage).length, 1);
  writeMediaProgress(storage, { ...entry, positionMs: 119_000 });
  assert.equal(readMediaProgress(storage).length, 0);
  assert.equal(isResumable({ positionMs: 4_000, durationMs: 120_000 }), false);
  storage.setItem("njc:media-progress:v1", JSON.stringify([{ ...entry, href: "//evil.test" }]));
  assert.equal(readMediaProgress(storage).length, 0);
});
