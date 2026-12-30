import type { premiumHomepageModules } from "@harborline/backend/schema";
import type { PlusCatalog } from "@/lib/njc-plus-catalog";
import { plusBands, type PlusItem, type PlusProgress } from "@/lib/njc-plus-item";

type Module = Pick<typeof premiumHomepageModules.$inferSelect, "id" | "moduleType" | "title" | "contentIds">;
export type PlusBandProps = { key: string; title: string; note?: string; items: PlusItem[]; href?: string; limit?: number; form?: "feature" | "row" | "sound" | "words" | "dates" };

const stageModules = ["lead", "live_now", "breaking_takeover"];
const maxStations = 12;

/**
 * Lays out the NJC+ home page. What the desk programmes always wins; anything
 * it leaves open is filled from the newest published titles. A band appears only
 * when it holds something the dial does not.
 */
export function composePlusHome({ catalog, modules, progress, comingSoon }: { catalog: PlusCatalog; modules: Module[]; progress: Map<string, PlusProgress>; comingSoon: PlusItem[] }) {
  const waiting = new Map(comingSoon.map((item) => [item.id, item]));
  const pick = (ids: string[]) => ids.flatMap((id) => waiting.get(id) ?? catalog.byId.get(id) ?? []);
  // Something to watch or look at earns a place on the dial before its release.
  const announced = comingSoon.filter((item) => item.hasTrailer || item.image || item.backdrop);
  const takeover = modules.find((module) => module.moduleType === "breaking_takeover" && pick(module.contentIds).length);
  const programmed = takeover ? pick(takeover.contentIds) : modules.filter((module) => stageModules.includes(module.moduleType)).flatMap((module) => pick(module.contentIds));
  const live = catalog.titles.filter((item) => item.isLive);
  const automatic = [
    ...catalog.titles.filter((item) => item.isBreaking),
    ...catalog.titles.filter((item) => item.isFeatured),
    ...catalog.titles.filter((item) => !["collection", "topic"].includes(item.kind)),
  ].slice(0, 7);
  const stations = unique(programmed.length ? [...live, ...programmed] : [...live, ...automatic, ...announced].map((item) => waiting.get(item.id) ?? item)).slice(0, maxStations);
  const shown = new Set(stations.map((item) => item.id));
  const bands: PlusBandProps[] = [];

  const unfinished = [...progress].filter(([, entry]) => !entry.completed && entry.positionMs > 5_000).flatMap(([id]) => catalog.byId.get(id) ?? []);
  const place = (module: Module | null) => {
    if (unfinished.length && !bands.some((band) => band.key === "continue")) {
      bands.push({ key: "continue", title: module?.title || "Pick up where you left off", items: unfinished.slice(0, 6), href: "/plus/history", limit: 4, form: "row" });
    }
  };

  const others = modules.filter((module) => !stageModules.includes(module.moduleType));
  const placesContinue = others.some((module) => ["continue_watching", "continue_listening"].includes(module.moduleType));
  if (!placesContinue) place(null);
  for (const entry of others) {
    if (["continue_watching", "continue_listening"].includes(entry.moduleType)) { place(entry); continue; }
    if (entry.moduleType === "upcoming" && !entry.contentIds.length) {
      if (comingSoon.length) bands.push({ key: entry.id, title: entry.title || "Coming soon", items: comingSoon, href: "/plus/coming-soon", limit: 4, form: "dates" });
      continue;
    }
    const items = entry.moduleType === "latest" && !entry.contentIds.length ? catalog.titles.slice(0, 9) : pick(entry.contentIds);
    if (!items.length) continue;
    items.forEach((item) => shown.add(item.id));
    bands.push({ key: entry.id, title: entry.title || (entry.moduleType === "latest" ? "New on NJC+" : "From the NJC+ desk"), items });
  }

  // A small catalog is already on the dial; repeating it below would only look padded.
  const leftOver = catalog.titles.filter((item) => !shown.has(item.id));
  for (const band of plusBands) {
    const items = leftOver.filter((item) => (band.kinds as readonly string[]).includes(item.kind));
    if (!items.length) continue;
    bands.push({ key: band.id, title: band.title, items: [...items, ...catalog.titles.filter((item) => shown.has(item.id) && (band.kinds as readonly string[]).includes(item.kind))], href: band.href, limit: 4, form: band.id === "reporting" ? "words" : undefined });
  }
  if (comingSoon.some((item) => !shown.has(item.id)) && !others.some((module) => module.moduleType === "upcoming")) {
    bands.push({ key: "coming-soon", title: "Coming soon", items: comingSoon, href: "/plus/coming-soon", limit: 4, form: "dates" });
  }
  return { stations, bands };
}

function unique(items: PlusItem[]) { return [...new Map(items.map((item) => [item.id, item])).values()]; }
