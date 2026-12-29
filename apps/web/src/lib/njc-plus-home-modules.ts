import { z } from "zod";

/** The parts of the NJC+ home page the desk can arrange. Each one does something viewers can see. */
export const plusHomeModuleKinds = {
  lead: { label: "On the dial", detail: "Titles people can tune between at the top of the page", place: "dial", titles: "required", max: 12 },
  breaking_takeover: { label: "Dial takeover", detail: "Replaces everything on the dial except live titles while it runs", place: "dial", titles: "required", max: 12 },
  editors_picks: { label: "Chosen titles", detail: "A band with your own heading and titles", place: "band", titles: "required", max: 24 },
  latest: { label: "Newest titles", detail: "Fills itself with the latest releases", place: "band", titles: "none", max: 0 },
  upcoming: { label: "Coming soon", detail: "Titles marked as coming soon, by date", place: "band", titles: "none", max: 0 },
  continue_watching: { label: "Pick up where you left off", detail: "Each viewer’s unfinished titles", place: "band", titles: "none", max: 0 },
} as const;
export type PlusHomeModuleKind = keyof typeof plusHomeModuleKinds;

const kinds = Object.keys(plusHomeModuleKinds) as [PlusHomeModuleKind, ...PlusHomeModuleKind[]];

/** Earlier Studio versions stored more names for the same few behaviours. */
export function plusHomeModuleKind(moduleType: string): PlusHomeModuleKind {
  if ((kinds as string[]).includes(moduleType)) return moduleType as PlusHomeModuleKind;
  if (moduleType === "live_now") return "lead";
  if (moduleType === "continue_listening") return "continue_watching";
  return "editors_picks";
}

export const plusHomeModule = z.object({
  id: z.uuid(),
  moduleType: z.enum(kinds),
  title: z.string().trim().max(120).default(""),
  contentIds: z.array(z.uuid()).max(24).default([]),
  enabled: z.boolean().default(true),
  startsAt: z.iso.datetime().nullable().default(null),
  endsAt: z.iso.datetime().nullable().default(null),
}).superRefine((value, context) => {
  if (value.startsAt && value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) context.addIssue({ code: "custom", path: ["endsAt"], message: "The end must come after the start" });
  if (value.contentIds.length > plusHomeModuleKinds[value.moduleType].max) context.addIssue({ code: "custom", path: ["contentIds"], message: "Too many titles in one part of the page" });
});
export const plusHomeArrangement = z.array(plusHomeModule).max(30);
export type PlusHomeModule = z.infer<typeof plusHomeModule>;

/** Changes whenever anyone saves, so one person cannot overwrite another without knowing. */
export function plusHomeFingerprint(modules: Array<{ id: string; updatedAt: Date }>) {
  const newest = Math.max(0, ...modules.map((module) => module.updatedAt.getTime()));
  return `${modules.length}:${newest}`;
}

/** Modules running at a moment, in page order. */
export function plusHomeRunning<T extends Pick<PlusHomeModule, "enabled"> & { startsAt: string | Date | null; endsAt: string | Date | null }>(modules: T[], at: Date) {
  return modules.filter((module) => module.enabled && (!module.startsAt || new Date(module.startsAt) <= at) && (!module.endsAt || new Date(module.endsAt) > at));
}
