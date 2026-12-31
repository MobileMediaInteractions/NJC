import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import { clip, socialMetadata } from "../src/lib/social/metadata";
import { isSocialPage, pageMetadata, plusMetadata, revisionOf, socialPages, type SocialPageId } from "../src/lib/social/pages";
import { readPreview } from "../src/lib/social/inspect";
import { compactStoryPresentation, storyPresentationSchema } from "../src/lib/story-presentation";

const app = new URL("../src/app/", import.meta.url).pathname;
const pages = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? pages(join(folder, entry.name)) : entry.name === "page.tsx" ? [join(folder, entry.name)] : []);
/** Pages that say nothing of their own on purpose: private, staff-only, redirecting or personal. */
const quiet = /^(?:studio|dev|distribution|courier-cut|login|sign-in|sign-up|auth|employee|offline|plus\/(?:account|history|my-list|courier-cut|invite|join\/success)|\(site\)\/(?:profile|saved|search|games\/you)|\(store\)\/games\/store\/(?:library|\[slug\]\/play))/;

test("every public page writes its own preview, so none borrows the homepage's", () => {
  const missing = pages(app).map((file) => relative(app, file)).filter((file) => !quiet.test(file)).filter((file) => !/pageMetadata\(|plusMetadata\(|socialMetadata\(|openGraph: \{/.test(readFileSync(join(app, file), "utf8")) && !/generateMetadata/.test(readFileSync(join(app, file), "utf8")));
  assert.deepEqual(missing, []);
});
test("each fixed page has a full, absolute preview with its own words", () => {
  const seen = new Set<string>();
  for (const id of Object.keys(socialPages) as SocialPageId[]) {
    const data = pageMetadata(id), graph = data.openGraph as { title: string; description: string; url: string; images: Array<{ url: string; width: number; height: number; alt: string }> };
    assert.match(graph.url, /^https?:\/\//); assert.match(graph.images[0].url, /^https?:\/\/.+\/social\/card\/c1\/wide\/page\//); assert.equal(graph.images[0].width, 1200); assert.ok(graph.images[0].alt.length > 5);
    assert.ok(graph.description.length > 30 && graph.description.length <= 200, id); assert.ok(!seen.has(graph.description), id); seen.add(graph.description);
    assert.equal((data.twitter as { card: string }).card, "summary_large_image");
  }
  assert.equal(isSocialPage("constructor"), false); assert.equal(isSocialPage("__proto__"), false);
});
test("NJC+ sections say nothing specific while NJC+ is closed", () => {
  const closed = plusMetadata("documentaries", false), open = plusMetadata("documentaries", true);
  assert.equal((closed.openGraph as { title: string }).title, "NJC+"); assert.equal((closed.robots as { index: boolean }).index, false); assert.match(JSON.stringify(closed.openGraph), /page%3Ahome/);
  assert.equal((open.openGraph as { title: string }).title, "Documentaries");
});
test("clipping keeps whole characters and whole words", () => {
  assert.equal(clip("Short", 20), "Short"); assert.equal(clip("Council adopts the budget after a long night", 20), "Council adopts the…");
  const family = "👨‍👩‍👧‍👦".repeat(30); assert.equal([...new Intl.Segmenter("en").segment(clip(family, 10))].length, 10); assert.ok(clip("Ñandú ".repeat(80), 200).length <= 200);
});
test("private pages can carry a preview and still stay out of search", () => { const data = socialMetadata({ title: "A", description: "B", path: "/games/r/x", index: false, picture: { url: "/p.png", width: 1, height: 1, alt: "c" } }); assert.equal((data.robots as { index: boolean }).index, false); assert.ok(data.openGraph); });
test("the inspector reads only the first head and names what is wrong", () => {
  const good = readPreview('<head><meta property="og:title" content="Council&#x27;s vote &amp; more"/><meta property="og:description" content="A description that is long enough to be useful to people."/><meta property="og:image" content="https://a.example/p.png"/><meta property="og:image:alt" content="x"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/></head>', "u", "u", 200);
  assert.equal(good.title, "Council's vote & more"); assert.deepEqual(good.warnings, []);
  const late = readPreview('<head></head><body><meta property="og:title" content="Late"/></body>', "u", "u", 200); assert.equal(late.inHead, false); assert.ok(late.warnings.length >= 3);
});
test("share wording is kept with the story, and an undescribed picture is refused", () => {
  const kept = storyPresentationSchema.parse({ layout: "standard", social: { headline: "Shorter", focusX: 20 } }); assert.deepEqual(compactStoryPresentation(kept), { layout: "standard", social: { headline: "Shorter", focusX: 20 } });
  assert.equal(compactStoryPresentation(storyPresentationSchema.parse({ layout: "standard", social: {} })), null);
  assert.equal(storyPresentationSchema.safeParse({ layout: "standard", social: { imageUrl: "https://a.example/p.jpg" } }).success, false);
});
test("a changed page gets a new picture address", () => { assert.notEqual(revisionOf("2027-01-01T00:00:00Z"), revisionOf("2027-01-01T00:00:01Z")); assert.equal(revisionOf(null), undefined); assert.equal(revisionOf("never"), undefined); });
