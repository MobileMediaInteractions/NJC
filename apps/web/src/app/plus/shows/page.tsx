import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Shows" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Shows" groups={[{ title: "Shows", kinds: ["show", "series", "miniseries"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No shows have been published yet." />;
}
