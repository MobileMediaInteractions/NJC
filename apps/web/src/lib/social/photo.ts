import "server-only";

import { getSiteOrigin } from "@/lib/origin";

const trusted = (url: URL) => url.origin === new URL(getSiteOrigin()).origin || (url.protocol === "https:" && (url.hostname.endsWith(".public.blob.vercel-storage.com") || url.hostname === "images.unsplash.com" || url.hostname === assetHost()));
const assetHost = () => { try { return new URL(process.env.NEXT_PUBLIC_ASSET_ORIGIN ?? "").hostname; } catch { return ""; } };
const drawable = /^image\/(?:jpeg|png)\b/, limit = 12_000_000;
async function read(url: string) {
  const response = await fetch(url, { headers: { accept: "image/jpeg,image/png" }, redirect: "error", signal: AbortSignal.timeout(6_000) });
  const type = response.headers.get("content-type") ?? ""; if (!response.ok || !drawable.test(type) || Number(response.headers.get("content-length") ?? 0) > limit) throw new Error(`Unusable picture (${response.status} ${type})`);
  const data = Buffer.from(await response.arrayBuffer()); if (data.length > limit) throw new Error("Picture is too large"); return `data:${type.split(";")[0]};base64,${data.toString("base64")}`;
}
/**
 * A photo the card can draw, or null so the card falls back to type alone. Only
 * the Courier's own picture hosts are read. The site's image service turns
 * WebP into JPEG, which the card needs, and makes it a sensible size.
 */
export async function cardPhoto(source: string | null | undefined): Promise<string | null> {
  if (!source) return null;
  try {
    const url = new URL(source, getSiteOrigin()); if (!trusted(url)) return null;
    const own = url.origin === new URL(getSiteOrigin()).origin, inside = own ? `${url.pathname}${url.search}` : url.toString();
    return await read(`${getSiteOrigin()}/_next/image?url=${encodeURIComponent(inside)}&w=1200&q=75`).catch(() => read(url.toString()));
  } catch (error) { console.error("A share picture’s photo could not be used", error instanceof Error ? error.message : error); return null; }
}
