import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/origin";
import { isSearchIndexingEnabled } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

export type SocialPicture = { url: string; width: number; height: number; alt: string };
export type SocialInput = {
  title: string; description: string;
  /** The lasting address, without tracking or sharing extras. */
  path: string;
  picture: SocialPicture;
  type?: "website" | "article" | "profile" | "video.other" | "music.song";
  siteName?: string;
  /** False keeps the page out of search. It can still have a full preview. */
  index?: boolean;
  /** What other apps show, when the page title alone would mean little out of context. */
  shareTitle?: string;
  /** Use the title as given, without the publication added after it. */
  exactTitle?: boolean;
  article?: { publishedTime?: string; modifiedTime?: string; authors?: string[]; section?: string; tags?: string[] };
};
export const absolute = (path: string) => { try { return new URL(path, getSiteOrigin()).toString(); } catch { return getSiteOrigin(); } };
/** Previews cut long text anywhere. This cuts it at a word, by letters people see rather than code units. */
export function clip(text: string, limit: number): string {
  const letters = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text.replace(/\s+/g, " ").trim())].map((part) => part.segment);
  if (letters.length <= limit) return letters.join("");
  const cut = letters.slice(0, limit - 1).join(""), space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "")}…`;
}
/**
 * The one builder for link previews. Every value is written out for every page,
 * because a field left blank would silently inherit the homepage's.
 */
export function socialMetadata(input: SocialInput): Metadata {
  const url = absolute(input.path), description = clip(input.description, 200), siteName = input.siteName ?? siteConfig.name, index = isSearchIndexingEnabled() && input.index !== false;
  const image = { url: absolute(input.picture.url), secureUrl: absolute(input.picture.url), width: input.picture.width, height: input.picture.height, alt: input.picture.alt, type: "image/png" };
  const shareTitle = input.shareTitle ?? input.title, shared = { title: shareTitle, description, url, siteName, locale: "en_US", images: [image] };
  return {
    title: input.exactTitle ? { absolute: input.title } : input.title, description,
    alternates: { canonical: url },
    robots: { index, follow: index, googleBot: { index, follow: index, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: input.type === "article" ? { type: "article", ...shared, ...input.article } : { type: input.type ?? "website", ...shared },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [{ url: image.url, alt: image.alt }] },
  };
}
