import type { LiveCoverageEvent, Story } from "@harborline/contracts";
import type { V3LeadArrangement, V3Presentation } from "@/lib/site-settings";

export const DEFAULT_STORY_IMAGE = "/assets/editorial/v1/garden-state-engraving.png";

/** The engraving is a brand fallback, not reporting. V3 sets those stories in type instead. */
export function hasEditorialImage(story: Pick<Story, "image">) {
  return Boolean(story.image) && !story.image.endsWith("/garden-state-engraving.png");
}

export type HomeLead = {
  story: Story;
  source: "scheduled" | "editor" | "breaking" | "latest";
  label: string;
};

export type RunDay = { key: string; label: string; stories: Story[] };
export type HomeSection = { slug: string; label: string; stories: Story[] };

export type HomeComposition = {
  arrangement: Exclude<V3LeadArrangement, "auto"> | "empty";
  lead: HomeLead | null;
  beside: Story[];
  run: RunDay[];
  sections: HomeSection[];
  video: Story[];
  liveTakeover: LiveCoverageEvent | null;
};

const breakingWindowMs = 12 * 60 * 60 * 1000;
const pairWindowMs = 36 * 60 * 60 * 1000;

export function activeScheduledLead(home: V3Presentation["home"], now = new Date()) {
  const time = now.getTime();
  return home.scheduledLeads
    .filter((item) => Date.parse(item.startsAt) <= time && Date.parse(item.endsAt) > time)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}

/** Story ids the page must load even when they are older than the latest page. */
export function requestedHomeStoryIds(home: V3Presentation["home"], now = new Date()) {
  return [...new Set([
    ...activeScheduledLead(home, now).map((item) => item.storyId),
    ...(home.leadStoryId ? [home.leadStoryId] : []),
    ...home.pinnedStoryIds,
  ])];
}

function dayKey(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
}

export function runDayLabel(iso: string, timeZone: string, now = new Date()) {
  const date = new Date(iso);
  const key = dayKey(date, timeZone);
  if (key === dayKey(now, timeZone)) return "Today";
  const age = Math.round((Date.parse(dayKey(now, timeZone)) - Date.parse(key)) / 86_400_000);
  if (age === 1) return "Yesterday";
  if (age > 1 && age < 7) return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(date);
  const sameYear = key.slice(0, 4) === dayKey(now, timeZone).slice(0, 4);
  return new Intl.DateTimeFormat("en-US", { timeZone, month: "long", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }).format(date);
}

export function buildRun(stories: Story[], timeZone: string, now = new Date()): RunDay[] {
  const days: RunDay[] = [];
  for (const story of [...stories].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
    const key = dayKey(new Date(story.publishedAt), timeZone);
    const current = days.at(-1);
    if (current?.key === key) current.stories.push(story);
    else days.push({ key, label: runDayLabel(story.publishedAt, timeZone, now), stories: [story] });
  }
  return days;
}

export function composeHome(input: {
  latest: Story[];
  requested?: Story[];
  home: V3Presentation["home"];
  liveEvent?: LiveCoverageEvent | null;
  timeZone: string;
  now?: Date;
}): HomeComposition {
  const now = input.now ?? new Date();
  const byId = new Map([...(input.requested ?? []), ...input.latest].map((story) => [story.id, story]));
  const latest = [...input.latest].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  let lead: HomeLead | null = null;
  let requestedArrangement: V3LeadArrangement = input.home.arrangement;
  for (const item of activeScheduledLead(input.home, now)) {
    const story = byId.get(item.storyId);
    if (!story) continue;
    lead = { story, source: "scheduled", label: item.label };
    requestedArrangement = item.arrangement;
    break;
  }
  const breaking = latest.find((story) => story.isBreaking && now.getTime() - Date.parse(story.publishedAt) < breakingWindowMs);
  if (!lead && breaking) lead = { story: breaking, source: "breaking", label: "Breaking" };
  if (!lead && input.home.leadStoryId) {
    const story = byId.get(input.home.leadStoryId);
    if (story) lead = { story, source: "editor", label: "" };
  }
  if (!lead && latest[0]) lead = { story: latest[0], source: "latest", label: "" };

  const liveTakeover = input.home.liveTakeover && input.liveEvent &&
    (input.liveEvent.status === "live" || input.liveEvent.status === "paused") ? input.liveEvent : null;

  if (!lead) {
    return { arrangement: "empty", lead: null, beside: [], run: [], sections: [], video: [], liveTakeover };
  }

  const leadId = lead.story.id;
  const pinned = input.home.pinnedStoryIds.map((id) => byId.get(id)).filter((story): story is Story => Boolean(story) && story!.id !== leadId);
  const pinnedIds = new Set(pinned.map((story) => story.id));
  const beside = [...pinned, ...latest.filter((story) => story.id !== leadId && !pinnedIds.has(story.id))].slice(0, 4);

  let arrangement: Exclude<V3LeadArrangement, "auto">;
  if (requestedArrangement !== "auto") arrangement = requestedArrangement;
  else {
    const second = beside[0];
    const concurrent = second && hasEditorialImage(second) && hasEditorialImage(lead.story) && !lead.story.isBreaking &&
      Math.abs(Date.parse(lead.story.publishedAt) - Date.parse(second.publishedAt)) < pairWindowMs && latest.length >= 8;
    arrangement = concurrent ? "pair" : "single";
  }
  if (arrangement === "pair" && !beside.length) arrangement = "single";
  if (arrangement === "cinematic" && !hasEditorialImage(lead.story)) arrangement = "single";

  const shownBeside = beside.slice(0, arrangement === "pair" ? 3 : 2);
  const used = new Set([leadId, ...shownBeside.map((story) => story.id)]);
  // With depth, the run is the full chronology. A small archive would only
  // repeat the lead area, so there the run carries the remaining reports.
  const small = latest.length < 8;
  const run = buildRun(small ? latest.filter((story) => !used.has(story.id)) : latest.slice(0, 7), input.timeZone, now);

  const video = latest.filter((story) => story.videoUrl && story.id !== leadId).slice(0, 4);
  if (!small && input.home.modules.includes("watch")) for (const story of video) used.add(story.id);
  const groups = new Map<string, HomeSection>();
  for (const story of latest) {
    if (used.has(story.id)) continue;
    const group = groups.get(story.category) ?? { slug: story.category, label: story.categoryLabel, stories: [] };
    if (group.stories.length < 5) group.stories.push(story);
    groups.set(story.category, group);
  }
  // Short archives stay in the run; a section needs enough depth to earn its own band.
  const sections = small ? [] : [...groups.values()].filter((group) => group.stories.length >= 2).slice(0, 5);

  return { arrangement, lead, beside: shownBeside, run, sections, video, liveTakeover };
}
