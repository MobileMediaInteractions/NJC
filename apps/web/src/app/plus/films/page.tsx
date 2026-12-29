import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const generateMetadata = async () => plusMetadata("films", await isNjcPlusPublicEnabled());

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Films" groups={[{ title: "Films", kinds: ["film"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No films have been published yet." />;
}
