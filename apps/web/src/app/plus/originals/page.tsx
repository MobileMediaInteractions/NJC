import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Originals" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Originals" intro="Made by The New Jersey Courier for NJC+." groups={[{ title: "To watch", kinds: ["documentary", "film", "show", "series", "miniseries", "video", "investigation", "episode", "clip"] }, { title: "To hear", kinds: ["podcast", "podcast_episode", "audio"] }, { title: "To read", kinds: ["story", "article", "breaking"] }]} filter={(item) => item.isOriginal} preview={(await searchParams).preview} empty="No originals have been published yet." />;
}
