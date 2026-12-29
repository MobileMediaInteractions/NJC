import "server-only";

import { ImageResponse } from "next/og";
import { cardFonts, cardFormats, picture, type CardFormat } from "@/lib/games/cards";
import { clip } from "@/lib/social/metadata";
import { siteConfig } from "@/lib/site";

export type SocialCard = { headline: string; section?: string; photo?: string | null; credit?: string; focus?: { x: number; y: number }; brand?: "courier" | "plus"; format: CardFormat; cache: string };
/** NJC+'s dial and the Courier's route line. They stand in when a page has no photograph. */
const dial = (width: number, height: number, line: string, light: string) => { const x = width * 0.62, y = height * 0.5, r = Math.min(width, height) * 0.4; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${Array.from({ length: 60 }, (_, index) => { const turn = (index / 60) * Math.PI * 2, long = index % 5 === 0, inner = r * (long ? 0.8 : 0.9), at = index === 8; return `<path d="M${(x + Math.sin(turn) * inner * (at ? 0.55 : 1)).toFixed(1)} ${(y - Math.cos(turn) * inner * (at ? 0.55 : 1)).toFixed(1)}L${(x + Math.sin(turn) * r).toFixed(1)} ${(y - Math.cos(turn) * r).toFixed(1)}" stroke="${at ? light : line}" stroke-opacity="${at ? 1 : long ? 0.75 : 0.32}" stroke-width="${at ? 14 : 5}"/>`; }).join("")}</svg>`; };
const route = (width: number, height: number, line: string, stop: string) => { const y = (part: number) => Math.round(height * part), x = (part: number) => Math.round(width * part), r = Math.round(Math.min(width, height) * 0.045); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><g fill="none" stroke-width="${r}" stroke-linejoin="round"><path stroke="${line}" stroke-opacity=".28" d="M${x(-0.1)} ${y(0.86)}H${x(0.32)}L${x(0.62)} ${y(0.5)}V${y(-0.1)}"/><path stroke="${line}" d="${width > height ? `M${x(-0.1)} ${y(0.68)}H${x(0.18)}` : `M${x(0.18)} ${y(1.1)}V${y(0.68)}`}L${x(0.5)} ${y(0.3)}H${x(1.1)}"/></g><circle cx="${x(0.5)}" cy="${y(0.3)}" r="${r * 1.35}" fill="${stop}" stroke="${line}" stroke-width="${r * 0.55}"/></svg>`; };

export async function socialCard({ headline, section, photo, credit, focus, brand = "courier", format, cache }: SocialCard) {
  const { width, height } = cardFormats[format], wide = format === "wide", plus = brand === "plus", ground = plus ? "#05070c" : "#173E32", ink = "#F6F8F5", accent = plus ? "#b9ff4a" : "#C49545";
  const text = clip(headline, format === "story" ? 170 : 130), long = [...text].length, artWidth = wide ? 520 : width, artHeight = wide ? height : format === "square" ? 520 : 1060;
  const size = (wide ? (long > 95 ? 46 : long > 60 ? 54 : long > 30 ? 64 : 76) : (long > 95 ? 58 : long > 60 ? 68 : 84)) + (format === "story" ? 12 : 0);
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: wide ? "row" : "column-reverse", width: "100%", height: "100%", background: ground, color: ink, fontFamily: "Geist" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: wide ? width - artWidth : width, flexGrow: 1, padding: wide ? "48px 44px 44px 52px" : format === "square" ? "44px 60px 48px" : "64px 72px 110px" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {section ? <div style={{ display: "flex", alignItems: "center", marginBottom: wide ? 22 : 24, fontSize: wide ? 28 : 34, fontWeight: 500 }}><div style={{ display: "flex", width: 44, height: 7, marginRight: 18, background: accent }} />{clip(section, 40)}</div> : null}
          <div style={{ display: "flex", fontFamily: plus ? "Geist" : "Newsreader", fontWeight: plus ? 700 : 500, fontSize: size, lineHeight: 1.06, letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>{text}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 20 }}><div style={{ display: "flex", fontFamily: plus ? "Geist" : "Newsreader", fontWeight: plus ? 700 : 500, fontSize: wide ? 32 : 40 }}>{plus ? "NJC+" : siteConfig.name}</div></div>
      </div>
      <div style={{ display: "flex", position: "relative", width: artWidth, height: artHeight, overflow: "hidden" }}>
        {/* next/image does not work inside ImageResponse. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={photo ?? picture((plus ? dial : route)(artWidth, artHeight, ink, accent))} width={artWidth} height={artHeight} style={photo ? { objectFit: "cover", objectPosition: `${focus?.x ?? 50}% ${focus?.y ?? 50}%` } : {}} />
        {photo && credit ? <div style={{ display: "flex", position: "absolute", right: 0, bottom: 0, maxWidth: artWidth, padding: "6px 12px", background: ground, fontSize: wide ? 17 : 22 }}>{clip(credit, 70)}</div> : null}
      </div>
    </div>,
    { width, height, fonts: await cardFonts(), headers: { "Cache-Control": cache } },
  );
}
/** Long enough to spare the server, short enough that an unpublished page's picture goes soon after it. */
export const cardCache = "public, max-age=300, s-maxage=600, stale-while-revalidate=60";
export const missingCard = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
