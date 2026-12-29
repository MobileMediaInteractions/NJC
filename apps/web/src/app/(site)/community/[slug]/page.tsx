import { socialMetadata } from "@/lib/social/metadata";
import { socialCardPath } from "@/lib/social/pages";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommunityBulletinDetail } from "@/components/community-bulletin-detail";
import { communityBulletinPath } from "@/lib/community-public-model";
import { getPublicCommunityBulletin } from "@/lib/public-community";
import { getSiteConfiguration } from "@/lib/site-settings";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function loadBulletin(slug: string) {
  const configuration = await getSiteConfiguration();
  if (!configuration.features.community) notFound();
  const bulletin = await getPublicCommunityBulletin(slug);
  if (!bulletin) notFound();
  return { bulletin, configuration };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { bulletin } = await loadBulletin((await params).slug);
  return { ...socialMetadata({ title: bulletin.title, description: bulletin.description, path: communityBulletinPath(bulletin.slug), picture: { url: socialCardPath("community", bulletin.slug), width: 1200, height: 630, alt: `${bulletin.title}. A community listing in The New Jersey Courier.` } }), title: `${bulletin.title} | In the Community` };
}

export default async function CommunityBulletinPage({ params }: Props) {
  const { bulletin, configuration } = await loadBulletin((await params).slug);
  return <CommunityBulletinDetail bulletin={bulletin} timezone={configuration.publication.timezone} />;
}
