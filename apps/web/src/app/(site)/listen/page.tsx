import type { Metadata } from "next";
import { ListenV3 } from "@/components/site-v3/watch-v3";
import { StoryCard } from "@/components/story-card";
import { getAudioStories } from "@/lib/content";
import { getSiteConfiguration } from "@/lib/site-settings";
import { getResolvedSiteDesign } from "@/lib/site-design";

export const metadata: Metadata = {
  title: "Listen",
  description: "Audio reports from The New Jersey Courier newsroom.",
  alternates: { canonical: "/listen" },
};

export default async function ListenPage() {
  const [stories, configuration] = await Promise.all([getAudioStories(), getSiteConfiguration()]);
  if (await getResolvedSiteDesign(configuration) === "v3") return <ListenV3 stories={stories} />;
  return (
    <div className="container-news py-10">
      <h1 className="text-5xl font-black tracking-[-0.055em] text-brand-navy">Listen</h1>
      {stories.length ? <div className="mt-8 space-y-8">{stories.map((story) => (
        <div key={story.id}><StoryCard story={story} size="horizontal" /><audio className="mt-3 w-full" controls preload="none" src={story.presentation!.audioUrl!} aria-label={story.headline} /></div>
      ))}</div> : <p className="mt-6 text-muted-foreground">No audio is published right now.</p>}
    </div>
  );
}
