import { inArray } from "drizzle-orm";
import Link from "next/link";
import { headers } from "next/headers";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { users } from "@harborline/backend/schema";
import { HomepageComposer, type HomepageRevision } from "@/components/studio/homepage-composer";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { getStudioUser } from "@/lib/auth";
import { getPublishedStoriesByIds } from "@/lib/content";
import { getSiteConfigurationHistory, getSiteConfigurationRecord, siteConfigurationSchema, type V3Presentation } from "@/lib/site-settings";
import { productionSiteDesign, siteDesignEnvironmentOverride } from "@/lib/site-design";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "Homepage" };

export default async function StudioHomepagePage() {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  if (!canPublishStory(viewer.role)) return <StudioShell viewer={viewer}><div className="desk-head"><div><h1>Homepage</h1><p>Only people who can publish stories can arrange the homepage. Ask an editor or administrator.</p></div></div></StudioShell>;
  const record = await getSiteConfigurationRecord();
  const { configuration } = record;
  const home = configuration.presentation.v3.home;
  const history = await loadHistory(home, configuration.publication.timezone);
  const homes = [home, ...history.map((item) => item.home)];
  const stories = await getPublishedStoriesByIds([...new Set(homes.flatMap((item) => [item.leadStoryId, ...item.pinnedStoryIds, ...item.scheduledLeads.map((lead) => lead.storyId)]).filter((id): id is string => Boolean(id)))]);
  const live = (siteDesignEnvironmentOverride() ?? productionSiteDesign(configuration.presentation.designMode, configuration.presentation.v3.state)) === "v3";
  const host = (await headers()).get("host") ?? "";
  return (
    <StudioShell viewer={viewer}>
      <div className="desk-head"><div><h1>Homepage</h1></div></div>
      {!live ? <p className="desk-notice">The V3 design is not live, so readers do not see this arrangement yet. {viewer.role === "admin" ? <Link href="/studio/settings?tab=design" className="underline">Open site design</Link> : "An administrator can make it live in Settings."}</p> : null}
      <HomepageComposer
        initial={home}
        revision={record.revision}
        titles={Object.fromEntries(stories.map((story) => [story.id, story.headline]))}
        live={live}
        history={history}
        timeZone={configuration.publication.timezone}
        previewPath={host.startsWith("studio.") ? "/homepage/preview" : "/studio/homepage/preview"}
      />
    </StudioShell>
  );
}

async function loadHistory(current: V3Presentation["home"], timeZone: string): Promise<HomepageRevision[]> {
  if (!hasDatabase()) return [];
  try {
    const rows = await getSiteConfigurationHistory(60);
    const seen = new Set([JSON.stringify(current)]);
    const versions = rows.flatMap((row) => {
      const parsed = siteConfigurationSchema.safeParse(row.value);
      if (!parsed.success) return [];
      const home = parsed.data.presentation.v3.home;
      const key = JSON.stringify(home);
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ row, home }];
    }).slice(0, 6);
    const people = versions.length ? await getDb().select({ clerkId: users.clerkId, name: users.displayName }).from(users).where(inArray(users.clerkId, versions.map((item) => item.row.changedByClerkId))) : [];
    const names = new Map(people.map((person) => [person.clerkId, person.name]));
    return versions.map(({ row, home }) => ({
      revision: row.revision, home, reason: row.reason,
      by: names.get(row.changedByClerkId) ?? "Former staff member",
      at: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(row.createdAt),
    }));
  } catch (error) {
    console.error("Homepage history lookup failed", error);
    return [];
  }
}
