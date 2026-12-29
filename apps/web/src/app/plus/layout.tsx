import type { Metadata, Viewport } from "next";
import { AudienceTracker } from "@/components/audience-tracker";
import { NjcPlusFooter } from "@/components/njc-plus/brand";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { plusFont } from "@/lib/njc-plus-font";
import { getSiteOrigin } from "@/lib/origin";
import "./plus.css";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#05070c", colorScheme: "dark" };

export async function generateMetadata(): Promise<Metadata> {
  const enabled = await isNjcPlusPublicEnabled();
  const shared = plusMetadata("home", enabled);
  return {
    ...shared,
    metadataBase: new URL(getSiteOrigin()),
    title: { default: "NJC+", template: "%s | NJC+" },
    applicationName: "NJC+",
    icons: { icon: njcPlusAssets.icon },
    // Each page states its own lasting address. A closed or missing title must not claim to be the NJC+ front page.
    alternates: undefined,
  };
}

export default function NjcPlusLayout({ children }: { children: React.ReactNode }) {
  return <div className={`njc-plus ${plusFont.variable}`}><AudienceTracker />{children}<NjcPlusFooter /></div>;
}
