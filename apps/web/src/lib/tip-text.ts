import { z } from "zod";

const address = /https?:\/\/[^\s<>"'`]+/gi, picture = /\.(?:jpe?g|png|webp|gif|avif)$/i;
/** Sentences often end right after a link, so closing marks don't belong to it. */
const tidy = (value: string) => { let url = value.replace(/[.,;:!?*]+$/, ""); while (/[)\]]$/.test(url) && (url.match(/[([]/g)?.length ?? 0) < (url.match(/[)\]]/g)?.length ?? 0)) url = url.slice(0, -1); return url.replace(/[.,;:!?*]+$/, ""); };
const parse = (value: string) => { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") && !url.username && !url.password ? url : null; } catch { return null; } };
const isPicture = (url: URL) => url.protocol === "https:" && picture.test(url.pathname);
export const maxTipLinks = 12, maxTipImages = 8;
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type TipDraft = { headline: string; body: string; links: string[]; images: Array<{ url: string; alt: string }>; removed: string[] };
/**
 * Sorts a tip into the parts of a public page. Picture addresses become pictures,
 * other addresses become links, and ways to reach the sender are taken out.
 */
export function draftFromTip(tip: { subject: string; body: string; name?: string | null; email?: string | null }): TipDraft {
  const links = new Set<string>(), images = new Set<string>(), removed = new Set<string>();
  const strip = (text: string) => {
    let clean = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => { removed.add("an email address"); return "[removed]"; }).replace(/(?<![\w/=-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]?\d{4}(?![\w/-])/g, () => { removed.add("a phone number"); return "[removed]"; });
    const name = tip.name?.trim(); if (name && name.length > 2) clean = clean.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(name)}(?![\\p{L}\\p{N}])`, "giu"), () => { removed.add("the sender’s name"); return "[removed]"; });
    return clean;
  };
  const lines = tip.body.replace(/\r\n?/g, "\n").split("\n").map((line) => {
    // Addresses are set aside first, so tidying the words can't break them.
    const kept: string[] = []; let only = line.trim().length > 0;
    const text = line.replace(address, (match) => {
      const value = tidy(match), url = parse(value), rest = match.slice(value.length); if (!url) return match;
      const clean = strip(value) === value; if (!clean) return `[removed]${rest}`;
      if (isPicture(url)) { images.add(url.toString()); return rest; }
      links.add(url.toString()); kept.push(value); return `\u0000${kept.length - 1}\u0000${rest}`;
    });
    if (text.replace(/\u0000\d+\u0000/g, "").replace(/[\s,;:.*•-]/g, "")) only = false;
    if (only && text !== line || only && kept.length) return null;
    return strip(text).replace(/\u0000(\d+)\u0000/g, (_, index: string) => kept[Number(index)]).replace(/[ \t]{2,}/g, " ").trimEnd();
  });
  return { headline: strip(tip.subject).trim(), body: lines.filter((line) => line !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim(), links: [...links].slice(0, maxTipLinks), images: [...images].slice(0, maxTipImages).map((url) => ({ url, alt: "" })), removed: [...removed] };
}
/** Splits text so web addresses inside a sentence can be shown as links. */
export function withLinks(text: string): Array<{ text: string; href?: string }> {
  const parts: Array<{ text: string; href?: string }> = []; let at = 0;
  for (const match of text.matchAll(address)) { const value = tidy(match[0]), url = parse(value); if (!url) continue; if (match.index > at) parts.push({ text: text.slice(at, match.index) }); parts.push({ text: value, href: url.toString() }); at = match.index + value.length; }
  if (at < text.length) parts.push({ text: text.slice(at) }); return parts;
}
const webAddress = z.string().trim().max(2_000).refine((value) => parse(value) !== null, "Enter a complete web address.");
export const publishTipInput = z.object({
  headline: z.string().trim().min(4, "Write a headline.").max(180),
  body: z.string().trim().max(10_000),
  links: z.array(webAddress).max(maxTipLinks),
  images: z.array(z.object({ url: webAddress.refine((value) => value.startsWith("https://"), "Pictures need an https address."), alt: z.string().trim().min(3, "Describe each picture for people who can’t see it.").max(300) })).max(maxTipImages),
}).refine((value) => value.body.length >= 10 || value.links.length + value.images.length > 0, "Add some words, a link or a picture.");
export const linkName = (value: string) => { const url = new URL(value), path = decodeURI(url.pathname).replace(/\/$/, ""); const name = `${url.hostname.replace(/^www\./, "")}${path}`; return name.length > 60 ? `${name.slice(0, 57)}…` : name; };
