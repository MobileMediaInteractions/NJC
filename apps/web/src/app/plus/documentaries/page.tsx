import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const generateMetadata = async () => plusMetadata("documentaries", await isNjcPlusPublicEnabled());

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Documentaries" groups={[{ title: "Documentaries", kinds: ["documentary"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No documentaries have been published yet." />;
}
