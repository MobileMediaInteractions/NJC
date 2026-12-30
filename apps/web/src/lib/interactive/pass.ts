import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Whether someone may play is decided once, by the same rules as every NJC+ title, and then carried in a short
 * signed pass. A game asks for hundreds of small files; this keeps each one closed without asking the database again.
 */
export const PASS_COOKIE = "njc_play", PASS_MINUTES = 30;
export type Pass = { content: string; game: string; user: string; until: number };
const sign = (text: string, secret: string) => createHmac("sha256", secret).update(`njc-interactive.${text}`).digest("base64url");
export function writePass(pass: Pass, secret: string) { const text = Buffer.from(JSON.stringify(pass)).toString("base64url"); return `${text}.${sign(text, secret)}`; }
export function readPass(value: string | undefined, secret: string, now = Date.now()): Pass | null {
  const [text, mark, extra] = (value ?? "").split("."); if (!text || !mark || extra !== undefined) return null;
  const right = Buffer.from(sign(text, secret)), given = Buffer.from(mark); if (right.length !== given.length || !timingSafeEqual(right, given)) return null;
  try { const pass = JSON.parse(Buffer.from(text, "base64url").toString()) as Pass; return typeof pass.until === "number" && pass.until > now && typeof pass.game === "string" ? pass : null; } catch { return null; }
}
/** Only plain names inside a game's own folder, and only the kinds of file a game is made of. */
const types: Record<string, string> = { js: "text/javascript; charset=utf-8", json: "application/json", glb: "model/gltf-binary", webp: "image/webp", png: "image/png", jpg: "image/jpeg", opus: "audio/ogg", flac: "audio/flac", ogg: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", webm: "audio/webm", mp4: "video/mp4", vtt: "text/vtt", woff2: "font/woff2" };
export function gameFile(parts: string[]) {
  if (parts.length < 2 || parts.length > 8 || !parts.every((part) => /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/.test(part) && !part.includes(".."))) return null;
  const type = types[parts.at(-1)!.split(".").at(-1)!.toLowerCase()]; return type ? { path: parts.join("/"), type } : null;
}
/** A members-first title opens to every signed-in account once its date has passed. No date means members only for good. */
export function exclusivityOver(title: { paywallPolicy: string; presentation?: { exclusiveUntil?: string | null } | null }, now = Date.now()) { const until = Date.parse(title.presentation?.exclusiveUntil ?? ""); return title.paywallPolicy === "njc_plus" && Number.isFinite(until) && until <= now; }
/** What the site checks about a save. The game itself checks the rest when it reads it back. */
export const MAX_SAVE = 200_000;
export function checkSave(value: unknown): { format: number; seconds: number; finished: boolean } | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null; const save = value as Record<string, unknown>;
  if (!Number.isInteger(save.format) || (save.format as number) < 1 || (save.format as number) > 10_000) return null;
  return { format: save.format as number, seconds: Math.min(10_000_000, Math.max(0, Math.round(Number(save.seconds) || 0))), finished: save.finished === true };
}
