import { NjcPlusPlatformIntros } from "@/components/studio/njc-plus-platform-intros";
import { getStudioUser } from "@/lib/auth";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "NJC+ intro" };

export default async function PlatformIntrosPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (!canPublishStory(viewer.role)) return <div className="desk-head"><div><h1>Intro</h1><p>Only people who can publish can change the NJC+ intro.</p></div></div>;
  const options = await getNjcPlusEditorOptions();
  return <><div className="desk-head"><div><h1>Intro</h1><p>The short NJC+ film that plays before every original. Any title can opt out on its own page.</p></div></div><NjcPlusPlatformIntros media={options.media.filter((item) => String(item.metadata?.mimeType).startsWith("video/") && item.metadata?.visibility === "public")} /></>;
}
