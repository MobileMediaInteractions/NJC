/** Which opener belongs in front of which original. One can be active in each place. */
export const introSlots = ["njc_plus", "films", "news", "special"] as const;
export type IntroSlot = (typeof introSlots)[number];
export const introSlotNames: Record<IntroSlot, { name: string; plays: string }> = {
  njc_plus: { name: "NJC+", plays: "Shows, series, podcasts and every other original" },
  films: { name: "NJC Films", plays: "Films and documentaries" },
  news: { name: "NJC", plays: "Investigations, live coverage and reporting" },
  special: { name: "NJC Special Report", plays: "Breaking coverage and any title marked as a special report" },
};
const films = ["film", "documentary"], news = ["investigation", "story", "article", "topic", "live"];
/** A title marked as a special report opens as one, whatever kind of title it is. */
export const introSlotForKind = (kind: string, specialReport = false): IntroSlot => specialReport || kind === "breaking" ? "special" : films.includes(kind) ? "films" : news.includes(kind) ? "news" : "njc_plus";
/** Special reports fall back to the NJC opener, and every place to the NJC+ one. */
export function chooseIntro<T extends { slot: string }>(active: readonly T[], kind: string, specialReport = false): T | null {
  const slot = introSlotForKind(kind, specialReport);
  return active.find((intro) => intro.slot === slot) ?? (slot === "special" ? active.find((intro) => intro.slot === "news") : undefined) ?? active.find((intro) => intro.slot === "njc_plus") ?? null;
}
/** Our own openers begin on black, so each is published with a still beside it. */
export const introStill = (url: string) => /\/assets\/idents\/v\d+\/[\w-]+\.mp4$/.test(url) ? url.replace(/\.mp4$/, ".jpg") : undefined;
