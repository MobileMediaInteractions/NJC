import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Watch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Watch" groups={[{ title: "Documentaries", kinds: ["documentary"] }, { title: "Films", kinds: ["film"] }, { title: "Shows", kinds: ["show", "series", "miniseries"] }, { title: "Investigations", kinds: ["investigation"] }, { title: "Video", kinds: ["video", "clip", "episode"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="Nothing to watch yet. New films and shows appear here as soon as they are published." />;
}
