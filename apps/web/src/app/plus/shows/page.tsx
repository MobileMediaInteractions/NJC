import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { NjcPlusSectionPage } from "@/components/njc-plus/section-page";

export const generateMetadata = async () => plusMetadata("shows", await isNjcPlusPublicEnabled());

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  return <NjcPlusSectionPage title="Shows" groups={[{ title: "Shows", kinds: ["show", "series", "miniseries"] }]} feature="njc_plus_video" preview={(await searchParams).preview} empty="No shows have been published yet." />;
}
