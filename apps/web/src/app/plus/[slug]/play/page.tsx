import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InteractivePlayer } from "@/components/njc-plus/interactive-player";
import { openInteractive } from "@/lib/interactive/service";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import { plusHref } from "@/lib/njc-plus-item";

/** Names the section, never the title, so a shared address gives nothing away. */
export async function generateMetadata(): Promise<Metadata> { return { ...plusMetadata("games", await isNjcPlusPublicEnabled()), robots: { index: false, follow: false } }; }

export default async function PlayPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> }) {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams]), opened = await openInteractive(slug, preview);
  if (opened.state === "closed") redirectUnavailableNjcPlus();
  if (opened.state === "missing") notFound();
  // The title page already explains signing in and membership.
  if (opened.state !== "open") redirect(plusHref(`/plus/${slug}`, preview === "studio"));
  return <main id="main-content"><InteractivePlayer slug={slug} title={opened.content.title} preview={opened.studioPreview} /></main>;
}
