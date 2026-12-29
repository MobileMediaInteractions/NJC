/** Which opener belongs in front of which original. One can be active in each place. */
export const introSlots = ["njc_plus", "films", "news"] as const;
export type IntroSlot = (typeof introSlots)[number];
export const introSlotNames: Record<IntroSlot, { name: string; plays: string }> = {
  njc_plus: { name: "NJC+", plays: "Shows, series, podcasts and every other original" },
  films: { name: "NJC Films", plays: "Films and documentaries" },
  news: { name: "NJC", plays: "Investigations, live coverage and reporting" },
};
const films = ["film", "documentary"], news = ["investigation", "story", "article", "topic", "live", "breaking"];
export const introSlotForKind = (kind: string): IntroSlot => films.includes(kind) ? "films" : news.includes(kind) ? "news" : "njc_plus";
/** Falls back to the NJC+ opener when a place has none of its own. */
export function chooseIntro<T extends { slot: string }>(active: readonly T[], kind: string): T | null {
  const slot = introSlotForKind(kind);
  return active.find((intro) => intro.slot === slot) ?? active.find((intro) => intro.slot === "njc_plus") ?? null;
}
/** Our own openers begin on black, so each is published with a still beside it. */
export const introStill = (url: string) => /\/assets\/idents\/v\d+\/[\w-]+\.mp4$/.test(url) ? url.replace(/\.mp4$/, ".jpg") : undefined;
