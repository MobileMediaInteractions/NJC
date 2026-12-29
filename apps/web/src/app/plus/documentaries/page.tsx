import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Documentaries" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Documentaries" groups={[{ title: "Documentaries", kinds: ["documentary"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No documentaries have been published yet." />;
}
