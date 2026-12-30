import { isTrailerExtra, premiumContainerKinds, premiumExtraNames, premiumKindFormat, type PremiumContentRecord, type PremiumExtraType } from "@/lib/njc-plus-contract";
import { siteConfig } from "@/lib/site";
import { youtubeVideoId } from "@/lib/youtube";

/** The public face of a title. Never carries its own media address, body copy or transcripts. */
export type PlusItem = {
  id: string; slug: string; kind: string; title: string; summary: string; parentId: string | null;
  format: "video" | "audio" | "article" | "interactive"; container: boolean;
  image: string | null; imageAlt: string; backdrop: string | null; poster: string | null;
  titleLogo: { url: string; alt: string } | null;
  durationMs: number | null; season: number | null; episode: number | null;
  publishedAt: string | null; arrivesAt: string | null; releaseNote: string | null; leavesAt: string | null;
  isLive: boolean; isOriginal: boolean; isFeatured: boolean; isBreaking: boolean;
  categories: string[]; tags: string[]; relatedIds: string[];
  episodeCount: number; seasonCount: number; status: string;
  /** Announced and not out yet. Its page holds the trailer and extras, never the programme. */
  upcoming: boolean; hasTrailer: boolean; extraType: string | null;
  /** Titles this one accompanies, and the name of the first one a viewer can open. */
  companionToIds: string[]; companionTo: string | null;
  /** A clip to play silently in the title's box: one chosen for this, or an open trailer. Never the programme. */
  preview: string | null;
};
export type PlusProgress = { positionMs: number; durationMs: number | null; completed: boolean; updatedAt: string };

export function plusItem(record: PremiumContentRecord, children: PremiumContentRecord[] = [], upcoming = false, now = new Date()): PlusItem {
  const look = record.presentation ?? {};
  const episodes = children.filter((child) => child.kind !== "clip");
  const seasons = new Set(episodes.map((child) => child.seasonNumber).filter((value) => value !== null));
  const arrives = record.availableFrom ?? record.scheduledAt;
  return {
    id: record.id, slug: record.slug, kind: record.kind, title: record.title, summary: record.summary, parentId: record.parentId,
    format: premiumKindFormat(record.kind), container: (premiumContainerKinds as readonly string[]).includes(record.kind),
    image: record.imageUrl, imageAlt: record.imageAlt ?? "", backdrop: look.backdropUrl ?? null, poster: look.posterUrl ?? null,
    titleLogo: look.titleLogoUrl ? { url: look.titleLogoUrl, alt: look.titleLogoAlt || record.title } : null,
    durationMs: record.durationMs, season: record.seasonNumber, episode: record.episodeNumber,
    publishedAt: record.publishedAt?.toISOString() ?? null, // A date that has passed without a release says nothing useful, so it is not shown.
    arrivesAt: upcoming && arrives && arrives > now ? arrives.toISOString() : null,
    releaseNote: look.releaseNote ?? null, leavesAt: record.availableUntil?.toISOString() ?? null,
    isLive: record.isLive, isOriginal: record.isOriginal, isFeatured: record.isFeatured, isBreaking: record.isBreaking,
    categories: record.categories, tags: record.tags, relatedIds: record.relatedIds,
    episodeCount: episodes.length, seasonCount: seasons.size, status: record.status,
    upcoming, hasTrailer: Boolean(look.trailerUrl) || children.some((child) => child.kind === "clip" && isTrailerExtra(child.presentation?.extraType)), extraType: look.extraType ?? null,
    companionToIds: look.companionToIds ?? [], companionTo: null,
    preview: previewOf(record, children),
  };
}

function previewOf(record: PremiumContentRecord, children: PremiumContentRecord[]) {
  const trailer = (entry: PremiumContentRecord) => entry.kind === "clip" && isTrailerExtra(entry.presentation?.extraType) && entry.paywallPolicy === "free" && entry.mediaMimeType?.startsWith("video/") ? entry.mediaUrl : null;
  const choices = [record.presentation?.previewUrl, trailer(record), record.presentation?.trailerUrl, ...children.toReversed().map(trailer)];
  return choices.find((url) => url && !youtubeVideoId(url)) ?? null;
}

const kindNames: Record<string, string> = {
  film: "Film", interactive: "Interactive film", documentary: "Documentary", show: "Show", series: "Series", miniseries: "Limited series", episode: "Episode",
  clip: "Extra", video: "Video", investigation: "Investigation", story: "Story", article: "Article", breaking: "Breaking coverage",
  live: "Live", audio: "Audio", podcast: "Podcast", podcast_episode: "Podcast episode", collection: "Collection", topic: "Topic",
};
export function plusKindName(kind: string) { return kindNames[kind] ?? "Title"; }

export function plusDuration(ms: number | null) {
  if (!ms) return null;
  if (ms < 59_500) return `${Math.max(1, Math.round(ms / 1_000))} sec`;
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} hr ${rest} min` : `${Math.floor(minutes / 60)} hr`;
}

const arrivalDay = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: siteConfig.timezone });
const arrivalTime = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone, timeZoneName: "short" });
const clock = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: siteConfig.timezone });
/** When a title arrives, in New Jersey time. Midnight reads as a date on its own. */
export function plusArrival(item: Pick<PlusItem, "arrivesAt" | "releaseNote">) {
  if (!item.arrivesAt) return item.releaseNote || "Coming soon";
  const date = new Date(item.arrivesAt);
  return (clock.format(date) === "00:00" ? arrivalDay : arrivalTime).format(date);
}

/** "Series, 2 seasons" or "Documentary, 52 min". Only facts that are recorded. */
export function plusFacts(item: PlusItem) {
  if (item.isLive) return "Live now";
  if (item.upcoming) return `${plusKindName(item.kind)}, ${item.arrivesAt ? plusArrival(item) : (item.releaseNote || "coming soon")}`;
  const parts = [item.kind === "clip" && item.extraType ? premiumExtraNames[item.extraType as PremiumExtraType] ?? plusKindName(item.kind) : plusKindName(item.kind)];
  if (item.container && item.episodeCount) {
    parts.push(item.seasonCount > 1 ? `${item.seasonCount} seasons` : `${item.episodeCount} ${item.episodeCount === 1 ? "episode" : "episodes"}`);
  } else if (item.season !== null && item.episode !== null) parts.push(`season ${item.season}, episode ${item.episode}`);
  const duration = plusDuration(item.durationMs);
  if (duration && !item.container) parts.push(duration);
  return parts.join(", ");
}

export function plusAction(item: PlusItem) {
  if (item.upcoming) return item.hasTrailer ? "Trailer and details" : "See details";
  if (item.isLive) return item.format === "audio" ? "Listen live" : "Watch live";
  if (item.kind === "collection" || item.kind === "topic") return "Open collection";
  if (item.container) return item.format === "audio" ? "Hear episodes" : "See episodes";
  if (item.format === "article") return "Read";
  if (item.format === "interactive") return "Play";
  return item.format === "audio" ? "Listen" : "Watch";
}

export const plusBands = [
  { id: "live", title: "Live", kinds: ["live"], href: "/plus/live" },
  { id: "documentaries", title: "Documentaries", kinds: ["documentary"], href: "/plus/documentaries" },
  { id: "films", title: "Films", kinds: ["film"], href: "/plus/films" },
  { id: "interactive", title: "Interactive films", kinds: ["interactive"], href: "/plus/games" },
  { id: "shows", title: "Shows", kinds: ["show", "series", "miniseries"], href: "/plus/shows" },
  { id: "reporting", title: "Reporting", kinds: ["investigation", "story", "article", "breaking"], href: "/plus/reporting" },
  { id: "podcasts", title: "Podcasts and audio", kinds: ["podcast", "podcast_episode", "audio"], href: "/plus/listen" },
  { id: "video", title: "Video", kinds: ["video", "clip", "episode"], href: "/plus/watch" },
  { id: "collections", title: "Collections", kinds: ["collection", "topic"], href: "/plus/collections" },
] as const;

/** Both ends of the companion link, from the titles a viewer can see. Nothing hidden is ever named. */
export function plusCompanions(item: Pick<PlusItem, "id" | "companionToIds">, visible: PlusItem[]) {
  const seen = new Map(visible.map((entry) => [entry.id, entry]));
  return {
    to: item.companionToIds.flatMap((id) => (id === item.id ? [] : seen.get(id) ?? [])),
    pieces: [...seen.values()].filter((entry) => entry.id !== item.id && entry.companionToIds.includes(item.id)),
  };
}

/** Keeps a staff preview inside the preview. */
export function plusHref(path: string, studioPreview = false) {
  return studioPreview ? `${path}${path.includes("?") ? "&" : "?"}preview=studio` : path;
}
