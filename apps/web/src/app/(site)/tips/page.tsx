import { TipList } from "@/components/tips/tip-parts";
import { getPublishedTips } from "@/lib/published-tips";
import { pageMetadata } from "@/lib/social/pages";
import { InfoPage } from "@/components/info-page";
import { TipForm } from "@/components/tip-form";

export const metadata = pageMetadata("tips");
export const dynamic = "force-dynamic";

export default async function TipsPage() {
  const tips = await getPublishedTips().catch((error) => { console.error("Published tips could not be read", error); return []; });
  return <InfoPage eyebrow="Contact the newsroom" title="What should Middlesex County know?" intro="Share a story idea, document, photo or observation with The New Jersey Courier assignment desk."><TipForm /><TipList tips={tips} /></InfoPage>; }
