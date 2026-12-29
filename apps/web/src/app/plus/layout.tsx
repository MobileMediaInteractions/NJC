import type { Metadata, Viewport } from "next";
import { AudienceTracker } from "@/components/audience-tracker";
import { NjcPlusFooter } from "@/components/njc-plus/brand";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { plusFont } from "@/lib/njc-plus-font";
import { getSiteOrigin } from "@/lib/origin";
import "./plus.css";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#05070c", colorScheme: "dark" };

export async function generateMetadata(): Promise<Metadata> {
  const enabled = await isNjcPlusPublicEnabled();
  const description = "Films, shows, audio and reporting from The New Jersey Courier.";
  return {
    metadataBase: new URL(getSiteOrigin()),
    title: { default: "NJC+", template: "%s | NJC+" },
    description,
    applicationName: "NJC+",
    icons: { icon: njcPlusAssets.icon },
    openGraph: { siteName: "NJC+", title: "NJC+", description, images: [njcPlusAssets.signalField] },
    twitter: { card: "summary_large_image", title: "NJC+", images: [njcPlusAssets.signalField] },
    robots: { index: enabled, follow: enabled },
  };
}

export default function NjcPlusLayout({ children }: { children: React.ReactNode }) {
  return <div className={`njc-plus ${plusFont.variable}`}><AudienceTracker />{children}<NjcPlusFooter /></div>;
}
