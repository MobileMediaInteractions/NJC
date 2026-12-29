import type { Metadata } from "next";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const metadata: Metadata = { title: "Collections" };

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Collections" groups={[{ title: "Collections", kinds: ["collection", "topic"] }]} preview={(await searchParams).preview} empty="No collections have been published yet." />;
}
