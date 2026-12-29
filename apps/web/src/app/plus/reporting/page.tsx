import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Reporting" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Reporting" groups={[{ title: "Investigations", kinds: ["investigation"] }, { title: "Stories", kinds: ["story", "article", "breaking"] }]} preview={(await searchParams).preview} empty="No NJC+ reporting has been published yet." />;
}
