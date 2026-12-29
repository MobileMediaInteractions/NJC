/*
 * Writes every piece of Courier Games art as a file, with a manifest.
 *   pnpm exec tsx scripts/export-games-art.ts          write the files
 *   pnpm exec tsx scripts/export-games-art.ts --check  fail if they are out of date
 * The drawings live in src/games/art. The same source always gives the same bytes.
 * Published versions are never overwritten: to change art, raise VERSION.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as art from "../src/games/art/art";
import { gameIds, games } from "../src/games/registry";

const VERSION = "v1", folder = join(import.meta.dirname, "..", "design", "games", VERSION), check = process.argv.includes("--check");
const all = ["games", ...gameIds] as const, name = (id: (typeof all)[number]) => (id === "games" ? "Courier Games" : games[id].name);
const files: Array<{ file: string; svg: string; description: string }> = [
  ...all.flatMap((id) => (["light", "dark"] as const).map((tone) => ({ file: `wordmark-${id}-on-${tone}.svg`, svg: art.wordmark(id, tone), description: `${name(id)} wordmark, for a ${tone} background` }))),
  ...all.map((id) => ({ file: `symbol-${id}.svg`, svg: art.symbol(id), description: `${name(id)} symbol` })),
  ...gameIds.flatMap((id) => ([[800, 800, "square"], [1200, 630, "wide"], [1080, 1180, "tall"]] as const).map(([width, height, shape]) => ({ file: `cover-${id}-${shape}.svg`, svg: art.cover(id, width, height, "art"), description: `${name(id)} cover, ${shape}` }))),
  { file: "hero.svg", svg: art.heroArt(), description: "The three games side by side" },
  ...(Object.keys(art.achievements) as art.AchievementId[]).map((id) => ({ file: `badge-${id}.svg`, svg: art.badge(id), description: `Achievement: ${art.achievements[id].name}` })),
  { file: "result-overprint-perfect.svg", svg: art.resultMark({ game: "overprint", solved: true, over: 0 }), description: "Overprint result, finished in the fewest moves" },
  { file: "result-alibi-second-try.svg", svg: art.resultMark({ game: "alibi", solved: true, attempts: 2, examined: 4 }), description: "Alibi result, closed on the second try" },
  { file: "result-misprint.svg", svg: art.resultMark({ game: "misprint", solved: true, strokes: [0, 1, 0, 0, 2, 0] }), description: "Misprint result" },
];
const manifest = { version: VERSION, source: "apps/web/src/games/art", attribution: "Original art made for The New Jersey Courier, drawn in code. No stock, traced or generated images.", licence: "Owned by The New Jersey Courier. All rights reserved.", fonts: "Lettering is drawn as shapes, so no font is embedded. Share pictures also use Newsreader and Geist, both under the SIL Open Font License, kept in src/assets/fonts.", files: files.map(({ file, svg, description }) => { const [, width, height] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!; return { file, width: Number(width), height: Number(height), bytes: Buffer.byteLength(svg), sha256: createHash("sha256").update(svg).digest("hex"), description }; }) };
const output = [...files.map(({ file, svg }) => [file, svg] as const), ["manifest.json", `${JSON.stringify(manifest, null, 2)}\n`] as const];
if (check) { const stale = output.filter(([file, text]) => { try { return readFileSync(join(folder, file), "utf8") !== text; } catch { return true; } }); if (stale.length) { console.error(`Out of date: ${stale.map(([file]) => file).join(", ")}`); process.exit(1); } console.log(`${output.length} files match their source.`); }
else { mkdirSync(folder, { recursive: true }); for (const [file, text] of output) writeFileSync(join(folder, file), text); console.log(`Wrote ${output.length} files to ${folder}`); }
