import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const generateMetadata = async () => plusMetadata("reporting", await isNjcPlusPublicEnabled());

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Reporting" groups={[{ title: "Investigations", kinds: ["investigation"] }, { title: "Stories", kinds: ["story", "article", "breaking"] }]} preview={(await searchParams).preview} empty="No NJC+ reporting has been published yet." />;
}
