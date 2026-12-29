import assert from "node:assert/strict";
import test from "node:test";
import { canPublishTips } from "../src/lib/newsroom-tips";
import { draftFromTip, publishTipInput, withLinks } from "../src/lib/tip-text";

const tip = { subject: "Sinkhole on Elm Street", name: "Dana Placeholder", email: "dana@example.com", body: "There’s a sinkhole near the school (see https://town.example.gov/roads/elm_(north)).\n\nhttps://pics.example.com/hole.JPG?size=large\nhttps://town.example.gov/agenda.pdf\n\nCall me at (732) 555-0142 or dana@example.com. Thanks, Dana Placeholder" };
test("pictures and links go to their own places", () => {
  const draft = draftFromTip(tip);
  assert.deepEqual(draft.images, [{ url: "https://pics.example.com/hole.JPG?size=large", alt: "" }]); assert.deepEqual(draft.links, ["https://town.example.gov/roads/elm_(north)", "https://town.example.gov/agenda.pdf"]);
  assert.match(draft.body, /see https:\/\/town\.example\.gov\/roads\/elm_\(north\)\)\./); assert.doesNotMatch(draft.body, /agenda\.pdf|hole\.JPG/);
});
test("nothing that reaches the sender is left in", () => {
  const draft = draftFromTip(tip), all = JSON.stringify(draft); assert.doesNotMatch(all, /555|dana|Placeholder/i); assert.equal(draft.removed.length, 3);
  assert.doesNotMatch(JSON.stringify(draftFromTip({ ...tip, body: "Mine: https://social.example/find?u=dana@example.com and more words" })), /dana/);
});
test("ordinary numbers survive", () => { const body = "Route 130 closed 2026-12-28, case 12345678, budget $1,250,000."; assert.equal(draftFromTip({ subject: "Road work", body }).body, body); });
test("unsafe addresses never become links or pictures", () => {
  const draft = draftFromTip({ subject: "Odd links", body: "javascript:alert(1) data:image/png;base64,AAAA http://pics.example.com/a.png https://user:pw@evil.example/x.png" });
  assert.deepEqual(draft.images, []); assert.deepEqual(draft.links, ["http://pics.example.com/a.png"]); assert.equal(withLinks("javascript:alert(1)").some((part) => part.href), false);
  assert.equal(publishTipInput.safeParse({ headline: "Fine", body: "Long enough text", links: ["javascript:alert(1)"], images: [] }).success, false);
  assert.equal(publishTipInput.safeParse({ headline: "Fine", body: "Long enough text", links: [], images: [{ url: "https://a.example/x.png", alt: "" }] }).success, false);
});
test("a tip that is only a picture can be published", () => { const draft = draftFromTip({ subject: "Look at this", body: "https://pics.example.com/one.png" }); assert.equal(draft.body, ""); assert.equal(publishTipInput.safeParse({ ...draft, images: [{ ...draft.images[0], alt: "A flooded road" }] }).success, true); });
test("reporters read tips but don't publish them", () => { assert.deepEqual((["admin", "editor", "producer", "reporter", "contributor"] as const).map(canPublishTips), [true, true, true, false, false]); });
