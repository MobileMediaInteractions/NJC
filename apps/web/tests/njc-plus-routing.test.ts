import assert from "node:assert/strict";
import test from "node:test";
import { njcPlusEntryPath } from "../src/lib/njc-plus-routing";
import { reservedPremiumSlugs } from "../src/lib/njc-plus-contract";

test("an unavailable NJC+ page leads to the beta entry, never to a title", () => {
  assert.equal(njcPlusEntryPath, "/plus/invite");
  assert.ok((reservedPremiumSlugs as readonly string[]).includes("invite"));
});
