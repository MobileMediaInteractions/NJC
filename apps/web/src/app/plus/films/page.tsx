import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Films" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Films" groups={[{ title: "Films", kinds: ["film"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No films have been published yet." />;
}
