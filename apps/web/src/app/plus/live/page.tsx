import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const generateMetadata = async () => plusMetadata("live", await isNjcPlusPublicEnabled());

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Live" groups={[{ title: "On air", kinds: ["live"] }, { title: "Developing coverage", kinds: ["breaking"] }]} feature="njc_plus_live" preview={(await searchParams).preview} empty="Nothing is live right now. Broadcasts appear here when they start." />;
}
