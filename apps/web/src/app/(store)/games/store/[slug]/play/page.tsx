import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InteractivePlayer } from "@/components/njc-plus/interactive-player";
import { openInteractive } from "@/lib/interactive/service";
import { findListing } from "@/lib/store/service";

export const metadata: Metadata = { title: "Playing", robots: { index: false, follow: false } };
export default async function StorePlayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, one = await findListing(slug); if (!one) notFound();
  const opened = await openInteractive(slug); if (opened.state !== "open") redirect(`/games/store/${slug}`);
  return <main id="main-content"><InteractivePlayer slug={slug} title={one.about.name} preview={false} back={`/games/store/${slug}`} /></main>;
}
