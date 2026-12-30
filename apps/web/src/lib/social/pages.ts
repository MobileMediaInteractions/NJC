import type { Metadata } from "next";
import { socialMetadata, type SocialInput } from "@/lib/social/metadata";

/** Part of every card address. Raise it when the drawing changes, so no cache keeps an old one. */
export const SOCIAL_CARD_VERSION = "c1";
export type SocialCardKind = "page" | "section" | "author" | "topic" | "live" | "community" | "tip" | "plus";
export const socialCardPath = (kind: SocialCardKind, key: string, format = "wide", revision?: string) => `/social/card/${SOCIAL_CARD_VERSION}/${format}/${kind}/${encodeURIComponent(key)}${revision ? `?v=${encodeURIComponent(revision)}` : ""}`;
/** Turns a saved date into a short address part, so an edited page gets a new picture address. */
export const revisionOf = (value?: string | Date | null) => { const time = value ? new Date(value).getTime() : Number.NaN; return Number.isFinite(time) ? time.toString(36) : undefined; };

type Page = { path: string; title: string; card: string; description: string };
/** Every fixed public page, in the words someone sees when a friend sends it. */
export const socialPages = {
  home: { path: "/", title: "The New Jersey Courier", card: "News from Middlesex County and the New Jersey Statehouse", description: "Local reporting from Middlesex County and the New Jersey Statehouse." },
  latest: { path: "/latest", title: "Latest Middlesex County and New Jersey News", card: "The latest from Middlesex County and New Jersey", description: "The latest local reporting from Middlesex County and New Jersey, updated throughout the day by The New Jersey Courier." },
  watch: { path: "/watch", title: "Watch", card: "Watch reports from the Courier", description: "Video reports from The New Jersey Courier newsroom." },
  listen: { path: "/listen", title: "Listen", card: "Listen to reports from the Courier", description: "Audio reports from The New Jersey Courier newsroom." },
  live: { path: "/live", title: "Live", card: "Live coverage from the Courier", description: "Live coverage and running updates from The New Jersey Courier, when news is happening." },
  weather: { path: "/weather", title: "Weather", card: "Weather for Middlesex County", description: "Current conditions and the forecast for Middlesex County, New Jersey." },
  community: { path: "/community", title: "In the Community | The New Jersey Courier", card: "What’s on across Middlesex County", description: "Find local events, gatherings, volunteer opportunities and community notices across Middlesex County." },
  "20-under-20": { path: "/20-under-20", title: "20 Under 20", card: "20 Under 20", description: "The New Jersey Courier’s 20 Under 20 initiative honors 20 exceptional New Jersey high school students who serve their communities." },
  newsletter: { path: "/newsletter", title: "Newsletters & alerts", card: "The news, in your inbox", description: "Get Middlesex County news from The New Jersey Courier by email or as alerts on your device." },
  tips: { path: "/tips", title: "Submit a news tip", card: "Know something we should report?", description: "Send a story idea, document, photo or observation to The New Jersey Courier’s assignment desk." },
  about: { path: "/about", title: "About The New Jersey Courier", card: "About the Courier", description: "Meet the county-first newsroom covering Middlesex County and the New Jersey Statehouse with local context and public-service reporting." },
  staff: { path: "/staff", title: "Our staff", card: "The people behind the Courier", description: "Meet the reporters and editors of The New Jersey Courier." },
  standards: { path: "/standards", title: "Editorial Standards and Corrections", card: "How we report, and how we correct", description: "The New Jersey Courier’s standards for accuracy, sourcing, corrections, independence and clearly labeled sponsored material." },
  press: { path: "/press", title: "Press kit", card: "Press kit", description: "Request and instantly generate an official New Jersey Courier media package with logos, publication background and editorial artwork." },
  "press-request": { path: "/press/request", title: "Request a press kit", card: "Request a press kit", description: "Ask The New Jersey Courier for official logos, background and artwork." },
  advertise: { path: "/advertise", title: "Advertise", card: "Advertising with the Courier", description: "How advertising with The New Jersey Courier will work, and when it opens." },
  accessibility: { path: "/accessibility", title: "Accessibility", card: "News should work for everyone", description: "How The New Jersey Courier supports keyboard use, readable contrast, reduced motion and assistive technology." },
  developers: { path: "/developers", title: "Developers", card: "Build with the Courier’s API", description: "Keys, feeds and documentation for developers using The New Jersey Courier’s API." },
  legal: { path: "/legal", title: "Legal center", card: "Legal and trust center", description: "The New Jersey Courier’s policies, terms and published legal notices." },
  privacy: { path: "/privacy", title: "Privacy policy", card: "Privacy policy", description: "What The New Jersey Courier collects, why, and the choices you have." },
  terms: { path: "/terms", title: "Terms of use", card: "Terms of use", description: "The terms for using The New Jersey Courier’s website and apps." },
  cookies: { path: "/cookies", title: "Cookie policy", card: "Cookie and storage policy", description: "What The New Jersey Courier stores in your browser, and how to choose." },
  dmca: { path: "/dmca", title: "DMCA and copyright", card: "Copyright notices", description: "How to send The New Jersey Courier a copyright notice." },
  "community-guidelines": { path: "/community-guidelines", title: "Community guidelines", card: "Community guidelines", description: "How comments and community conversation work at The New Jersey Courier." },
  "data-requests": { path: "/data-requests", title: "Privacy data requests", card: "Ask about your data", description: "Ask The New Jersey Courier to show, correct, export or delete the data it holds about you." },
  "api-terms": { path: "/api-terms", title: "API terms", card: "API terms", description: "The terms for The New Jersey Courier’s developer keys and API." },
  "developer-agreement": { path: "/developer-agreement", title: "Developer agreement", card: "Developer agreement", description: "The agreement for applications that use The New Jersey Courier’s APIs, feeds or SDKs." },
  links: { path: "/", title: "The Courier on Social", card: "The latest from the Courier", description: "The latest reporting shared by The New Jersey Courier." },
} as const satisfies Record<string, Page>;
export type SocialPageId = keyof typeof socialPages;
export const isSocialPage = (value: string): value is SocialPageId => Object.hasOwn(socialPages, value);
export function pageMetadata(id: SocialPageId, extra: Partial<SocialInput> = {}): Metadata {
  const page = socialPages[id];
  return socialMetadata({ title: page.title, shareTitle: extra.title ?? page.card, description: page.description, path: page.path, picture: { url: socialCardPath("page", id), width: 1200, height: 630, alt: `${page.card}. The New Jersey Courier.` }, ...extra });
}
/** NJC+ sections. While NJC+ is closed to the public they all say the same thing, and stay out of search. */
export const plusPages = {
  home: ["", "NJC+", "Films, shows, audio and reporting from The New Jersey Courier."], watch: ["/watch", "Watch", "Documentaries, films and shows on NJC+."], listen: ["/listen", "Listen", "Podcasts and audio on NJC+."], live: ["/live", "Live", "Live programming on NJC+."],
  shows: ["/shows", "Shows", "Shows and series on NJC+."], films: ["/films", "Films", "Films on NJC+."], documentaries: ["/documentaries", "Documentaries", "Documentaries on NJC+."], originals: ["/originals", "Originals", "Made by The New Jersey Courier for NJC+."], reporting: ["/reporting", "Reporting", "Investigations and stories on NJC+."],
  games: ["/games", "Games", "Games are coming to NJC+."], collections: ["/collections", "Collections", "Collections on NJC+."], discover: ["/discover", "Discover", "Find something to watch, hear or read on NJC+."], "coming-soon": ["/coming-soon", "Coming soon", "What’s coming to NJC+."], search: ["/search", "Search", "Search NJC+."], join: ["/join", "Membership", "How to join NJC+ from The New Jersey Courier."],
} as const;
export type PlusPageId = keyof typeof plusPages;
export function plusMetadata(id: PlusPageId, isPublic: boolean): Metadata {
  const [path, title, line] = plusPages[id], closed = !isPublic && id !== "home", description = closed ? plusPages.home[2] : line;
  const data = socialMetadata({ title: closed ? "NJC+" : title, description, path: `/plus${path}`, siteName: "NJC+", index: isPublic && id !== "search", picture: { url: socialCardPath("plus", isPublic ? `page:${id}` : "page:home"), width: 1200, height: 630, alt: "NJC+ from The New Jersey Courier." } });
  return { ...data, title: id === "home" ? { absolute: "NJC+" } : title };
}

/** Sections with a public page. */
export const validCategories: string[] = [
  "middlesex",
  "statehouse",
  "public-square",
  "opinion",
  "sports",
  "jersey-laurels",
  "investigates",
  "weather",
];
