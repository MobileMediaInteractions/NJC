import { getPublicLiveEvents } from "@/lib/live-coverage";
import { getAudioStories, getPublishedStories, getPublishedStoriesByIds } from "@/lib/content";
import { composeHome, requestedHomeStoryIds, type HomeComposition } from "@/lib/home-composition";
import { getPublicCommunityBulletins } from "@/lib/public-community";
import type { SiteConfiguration } from "@/lib/site-settings";
import type { Story } from "@/lib/types";

export type HomePageData = {
  composition: HomeComposition;
  community: Awaited<ReturnType<typeof getPublicCommunityBulletins>>;
  audio: Story[];
  date: string;
};

/** Everything the V3 homepage shows. The Studio preview uses the same path with a draft and a chosen time. */
export async function loadHomePage(configuration: SiteConfiguration, now = new Date()): Promise<HomePageData> {
  const home = configuration.presentation.v3.home;
  const [stories, liveEvents, community, audio] = await Promise.all([
    getPublishedStories({ limit: 24 }),
    getPublicLiveEvents(3).catch((error) => {
      console.error("Homepage live desk lookup failed", error);
      return [];
    }),
    configuration.features.community ? getPublicCommunityBulletins(3) : { bulletins: [], available: true },
    home.modules.includes("listen") ? getAudioStories() : [],
  ]);
  const loaded = new Set(stories.map((story) => story.id));
  const requested = await getPublishedStoriesByIds(requestedHomeStoryIds(home, now).filter((id) => !loaded.has(id)));
  const timeZone = configuration.publication.timezone;
  return {
    composition: composeHome({ latest: stories, requested, home, liveEvent: liveEvents.find((event) => event.status === "live" || event.status === "paused"), timeZone, now }),
    community,
    audio: audio.slice(0, 3),
    date: new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone }).format(now),
  };
}
