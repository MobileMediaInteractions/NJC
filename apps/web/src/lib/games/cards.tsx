import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cover, PAPER, resultMark, symbol, wordmark } from "@/games/art/art";
import { games, type GameId } from "@/games/registry";
import { detail, outcome, sentence, type GameScore } from "@/games/score";

export const cardFormats = { wide: { width: 1200, height: 630 }, square: { width: 1080, height: 1080 }, story: { width: 1080, height: 1920 } } as const;
export type CardFormat = keyof typeof cardFormats;
export const isCardFormat = (value: unknown): value is CardFormat => typeof value === "string" && Object.hasOwn(cardFormats, value);
/** Part of every picture address. Raise it when the drawing changes, so no cache keeps an old one. */
export const CARD_VERSION = "g1";

let fonts: Promise<Array<{ name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" }>> | null = null;
export function cardFonts() {
  return fonts ??= Promise.all(([["Newsreader", "Newsreader-500.ttf", 500], ["Geist", "Geist-500.ttf", 500], ["Geist", "Geist-700.ttf", 700]] as const).map(async ([name, file, weight]) => { const data = await readFile(join(process.cwd(), "src/assets/fonts", file)); return { name, weight, style: "normal" as const, data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer }; })).catch((error) => { fonts = null; throw error; });
}
export const picture = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const ratio = (svg: string) => { const [, width, height] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!; return Number(width) / Number(height); };
// next/image does not work inside ImageResponse.
// eslint-disable-next-line @next/next/no-img-element
const Art = ({ svg, width }: { svg: string; width: number }) => <img alt="" src={picture(svg)} width={Math.round(width)} height={Math.round(width / ratio(svg))} />;

/** A picture for a game, an edition or a result. Built on the server, with no browser or 3D involved. */
export async function gameCard(input: { game: GameId; label: string; format: CardFormat; score?: GameScore; cache: string }) {
  const { game, format, score } = input, { width, height } = cardFormats[format], wide = format === "wide", colors = games[game].colors;
  const dark = game === "alibi", ground = score ? (dark ? colors.ground : game === "overprint" ? PAPER : colors.ground) : dark ? colors.ink : game === "overprint" ? PAPER : colors.ground;
  const light = ground !== colors.ink, ink = light ? colors.ink : "#F3F7F4";
  const artWidth = wide ? 630 : width, artHeight = wide ? 630 : format === "square" ? 560 : 1180;
  const art = score
    ? resultMark(score.game === "overprint" ? { game: "overprint", solved: score.solved, over: Math.max(0, score.moves - score.par) } : score.game === "alibi" ? { game: "alibi", solved: score.solved, attempts: score.attempts, examined: score.examined } : { game: "misprint", solved: score.solved, strokes: score.strokes })
    : cover(game, artWidth, artHeight, "card");
  const panel = wide ? 570 : width, inner = panel - (wide ? 92 : 128), name = wordmark(game, light ? "light" : "dark");
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: wide ? "row" : "column", width: "100%", height: "100%", background: ground, color: ink, fontFamily: "Geist" }}>
      <div style={{ display: "flex", width: artWidth, height: artHeight, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {score ? <Art svg={art} width={Math.min(artWidth, artHeight)} /> : <Art svg={art} width={artWidth} />}
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: panel, flexGrow: 1, padding: wide ? "46px" : "44px 64px 60px" }}>
        <Art svg={name} width={game === "alibi" ? inner * (wide ? 0.7 : 0.42) : inner * (wide ? 1 : 0.8)} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontWeight: 700, fontSize: wide ? 34 : 44 }}>{input.label}</div>
          <div style={{ display: "flex", marginTop: 12, fontFamily: "Newsreader", fontSize: score ? (wide ? 62 : 84) : wide ? 45 : 60, lineHeight: 1.06, letterSpacing: "-0.02em" }}>{score ? sentence(outcome(score)) : games[game].invite}</div>
          {score ? <div style={{ display: "flex", marginTop: 14, fontSize: wide ? 28 : 36 }}>{sentence(detail(score))}</div> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: wide ? 24 : 32, fontWeight: 500 }}><Art svg={symbol("games")} width={wide ? 44 : 60} />The New Jersey Courier</div>
      </div>
    </div>,
    { width, height, fonts: await cardFonts(), headers: { "Cache-Control": input.cache } },
  );
}
/** The Courier Games picture, for the hub and as the safe answer when an edition cannot be drawn. */
export async function hubCard(format: CardFormat, cache: string) {
  const { width, height } = cardFormats[format], wide = format === "wide", across = wide ? 3 : 1, tileWidth = Math.ceil(width / across), tileHeight = wide ? 400 : Math.round((height * 0.72) / 3);
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#173E32", color: "#F3F7F4", fontFamily: "Geist" }}>
      <div style={{ display: "flex", flexWrap: "wrap", width, height: tileHeight * (wide ? 1 : 3) }}>{(["overprint", "alibi", "misprint"] as const).map((game) => <Art key={game} svg={cover(game, tileWidth, tileHeight, `hub${game}`)} width={tileWidth} />)}</div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flexGrow: 1, padding: wide ? "38px 48px" : "54px 64px" }}><Art svg={wordmark("games", "dark")} width={wide ? 620 : 860} /><div style={{ display: "flex", fontFamily: "Newsreader", fontSize: wide ? 40 : 52 }}>Three new puzzles a day from The New Jersey Courier</div></div>
    </div>,
    { width, height, fonts: await cardFonts(), headers: { "Cache-Control": cache } },
  );
}
