import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Listen" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Listen" groups={[{ title: "Podcasts", kinds: ["podcast"] }, { title: "Episodes", kinds: ["podcast_episode"] }, { title: "Audio", kinds: ["audio"] }]} feature={["njc_plus_audio", "njc_plus_podcasts"]} preview={(await searchParams).preview} empty="Nothing to hear yet. Podcasts and audio appear here as soon as they are published." />;
}
