import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicV3 } from "@/components/site-v3/lists-v3";
import { StoryCard } from "@/components/story-card";
import { getSiteConfiguration } from "@/lib/site-settings";
import { getResolvedSiteDesign } from "@/lib/site-design";
import { isSearchIndexingEnabled } from "@/lib/seo";
import { getPublicPackage } from "@/lib/story-packages";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const storyPackage = await getPublicPackage((await params).slug).catch(() => null);
  if (!storyPackage) return {};
  const index = isSearchIndexingEnabled() && storyPackage.items.length > 0;
  return { title: storyPackage.title, description: storyPackage.summary || undefined, alternates: { canonical: `/topics/${storyPackage.slug}` }, robots: { index, follow: index } };
}

export default async function TopicPage({ params }: Props) {
  const storyPackage = await getPublicPackage((await params).slug);
  if (!storyPackage) notFound();
  if (await getResolvedSiteDesign(await getSiteConfiguration()) === "v3") return <TopicV3 storyPackage={storyPackage} />;
  return (
    <div className="container-news py-10">
      <h1 className="text-5xl font-black tracking-[-0.055em] text-brand-navy">{storyPackage.title}</h1>
      {storyPackage.summary ? <p className="mt-3 max-w-2xl text-muted-foreground">{storyPackage.summary}</p> : null}
      <div className="mt-8 space-y-6">{storyPackage.items.map((item) => item.kind === "story" ? <StoryCard key={item.story.id} story={item.story} size="horizontal" /> : null)}</div>
    </div>
  );
}
