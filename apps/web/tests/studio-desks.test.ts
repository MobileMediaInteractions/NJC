import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { count, eq } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { mediaAssets, mediaAssetUsages } from "@harborline/backend/schema";
import { liveEventUpdateInput } from "../src/lib/live-coverage";

test("media can be listed and sorted by how often it is used", async () => {
  // An unaliased count inside the joined subquery made every library request fail.
  const usage = new QueryBuilder().select({ assetId: mediaAssetUsages.assetId, value: count().as("value") }).from(mediaAssetUsages).groupBy(mediaAssetUsages.assetId).as("media_usage");
  assert.match(new QueryBuilder().select({ value: usage.value }).from(mediaAssets).leftJoin(usage, eq(mediaAssets.id, usage.assetId)).toSQL().sql, /"media_usage"/);
  assert.match(await readFile(new URL("../src/app/api/v1/studio/media/route.ts", import.meta.url), "utf8"), /value: count\(\)\.as\("value"\)/);
});

test("a live desk with a long title can still be ended", () => {
  assert.equal(liveEventUpdateInput.safeParse({ transition: "end", confirmation: "x".repeat(180) }).success, true);
});

test("every finance page checks the finance capability before reading records", async () => {
  for (const page of ["page", "ledger/page", "settings/page", "reconciliation/page"]) {
    const source = await readFile(new URL(`../src/app/studio/finance/${page}.tsx`, import.meta.url), "utf8");
    const guard = source.indexOf("if (!viewer) return null;"), load = source.search(/await (?:loadFinanceDashboard|getFinanceSettings|Promise\.all)/);
    assert.ok(guard > 0 && guard < load, page);
  }
});
