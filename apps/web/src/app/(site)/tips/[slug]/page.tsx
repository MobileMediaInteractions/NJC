import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TipBody, TipMeta } from "@/components/tips/tip-parts";
import { getPublishedTip } from "@/lib/published-tips";
import { socialMetadata } from "@/lib/social/metadata";
import { revisionOf, socialCardPath } from "@/lib/social/pages";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tip = await getPublishedTip((await params).slug); if (!tip) return { robots: { index: false, follow: false } };
  return socialMetadata({ title: tip.headline, description: `A tip sent in by a reader. ${tip.body}`, path: `/tips/${tip.slug}`, type: "article", picture: { url: socialCardPath("tip", tip.slug, "wide", revisionOf(tip.updatedAt)), width: 1200, height: 630, alt: `${tip.headline}. Sent in by a reader of The New Jersey Courier.` } });
}
export default async function PublishedTipPage({ params }: Props) {
  const tip = await getPublishedTip((await params).slug); if (!tip) notFound();
  return <article className="tip"><p><Link href="/tips">News tips</Link></p><h1>{tip.headline}</h1><TipMeta tip={tip} /><p className="tip__origin">A reader sent this in and our editors published it. It isn’t a Courier report.</p><TipBody tip={tip} /><p className="tip__more"><Link href="/tips">Send us a tip</Link></p></article>;
}
