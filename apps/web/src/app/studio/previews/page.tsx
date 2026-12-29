import type { Metadata } from "next";
import { LinkInspector } from "@/components/studio/link-inspector";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { getStudioUser } from "@/lib/auth";
import { getPublishedStories } from "@/lib/content";

export const metadata: Metadata = { title: "Link previews" };
export default async function PreviewsPage() {
  const viewer = await getStudioUser(); if (!viewer) return <StudioGate><></></StudioGate>;
  const [story] = await getPublishedStories({ limit: 1 }).catch(() => []);
  return <StudioShell viewer={viewer}><div className="desk"><header className="desk-head"><h1>Link previews</h1><p>See what a chat app or social network receives when someone shares a Courier page.</p></header><LinkInspector start={story ? `/story/${story.slug}` : "/"} canRefresh={["admin", "editor", "producer"].includes(viewer.role)} suggestions={[...(story ? [{ name: "the latest story", path: `/story/${story.slug}` }] : []), { name: "the front page", path: "/" }, { name: "Watch", path: "/watch" }, { name: "Courier Games", path: "/games" }]} /></div></StudioShell>;
}
