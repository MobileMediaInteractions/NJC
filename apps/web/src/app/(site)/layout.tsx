import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteFooterV3 } from "@/components/site-v3/site-footer-v3";
import { SiteFooterV2 } from "@/components/site-v2/site-footer-v2";
import { GoogleAdSenseScript } from "@/components/google-ads";
import { GoogleAnalytics } from "@/components/google-analytics";
import { AdBlockNotice } from "@/components/ad-block-notice";
import { CourierEasterEgg } from "@/components/courier-easter-egg";
import { hasAdFreeNjcPlusAccess } from "@/lib/advertising";
import {
  getSiteConfiguration,
  isGoogleAdsLive,
  isGoogleAnalyticsLive,
  normalizePublisherId,
} from "@/lib/site-settings";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { normalizeStudioHref } from "@/lib/site-account";
import { hasPublicStaffProfiles } from "@/lib/staff-profiles";
import { PublicPwaShell } from "@/components/pwa/public-pwa-shell";
import { getAudioStories } from "@/lib/content";
import { SitePlayerProvider } from "@/components/media/site-player";
import { getGameSettings } from "@/lib/games/settings";
import { getResolvedSiteDesign } from "@/lib/site-design";

export const dynamic = "force-dynamic";

export default async function PublicSiteLayout({ children }: { children: React.ReactNode }) {
  const [configuration, plusEnabled, staffPageEnabled, adFree] = await Promise.all([
    getSiteConfiguration(),
    isNjcPlusPublicEnabled(),
    hasPublicStaffProfiles().catch((error) => {
      console.error("Public staff navigation lookup failed", error);
      return false;
    }),
    hasAdFreeNjcPlusAccess(),
  ]);
  const advertising = configuration.advertising;
  const design = await getResolvedSiteDesign(configuration);
  const gamesOpen = await getGameSettings().then(({ settings }) => settings.open).catch((error) => { console.error("Games settings lookup failed", error); return false; });
  const footerFeatures = { ...configuration.features, games: gamesOpen };
  const audioAvailable = design === "v3" && (await getAudioStories()).length > 0;
  const googleAnalytics = configuration.measurement.googleAnalytics;
  const hasConfiguredSurface = advertising.autoAds || Object.values(advertising.placements).some((placement) => placement.enabled);
  const advertisingLive = !adFree && isGoogleAdsLive(configuration) && hasConfiguredSurface;
  return (
    <PublicPwaShell nativeApps={configuration.nativeApps}>
      <div className={`public-design-root site-${design}`} data-site-design={design}>
      <GoogleAnalytics
        enabled={isGoogleAnalyticsLive(configuration)}
        measurementId={googleAnalytics.measurementId}
      />
      <GoogleAdSenseScript enabled={advertisingLive} publisherId={normalizePublisherId(advertising.publisherId)} />
      <AdBlockNotice
        enabled={advertisingLive && advertising.adBlockNoticeEnabled}
        promoEnabled={advertising.adFreePromoEnabled}
        promoText={advertising.adFreePromoText}
        promoHref={advertising.adFreePromoHref}
      />
      <CourierEasterEgg configuration={configuration.easterEgg} />
      <SiteHeader
        publication={configuration.publication}
        gamesOpen={gamesOpen}
        navigation={[...configuration.navigation, ...(gamesOpen && design !== "v3" ? [{ label: "Games", href: "/games" }] : [])].filter(
          (item) => (item.href !== "/staff" || staffPageEnabled) &&
            (item.href !== "/community" || configuration.features.community),
        )}
        features={configuration.features}
        plusEnabled={plusEnabled}
        clerkEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}
        studioHref={normalizeStudioHref(process.env.NEXT_PUBLIC_STUDIO_URL)}
        design={design}
        audioAvailable={audioAvailable}
        v2TranslucentHeader={configuration.presentation.v2.useTranslucentHeader}
      />
      {design === "v3" ? <SitePlayerProvider><main id="main-content" className="flex-1">{children}</main></SitePlayerProvider> : <main id="main-content" className="flex-1">{children}</main>}
      {design === "v3" ? (
        <SiteFooterV3 publication={configuration.publication} features={footerFeatures} staffPageEnabled={staffPageEnabled} easterEggEnabled={configuration.easterEgg.enabled} />
      ) : design === "v2" ? (
        <SiteFooterV2 publication={configuration.publication} features={footerFeatures} staffPageEnabled={staffPageEnabled} easterEggEnabled={configuration.easterEgg.enabled} />
      ) : (
        <SiteFooter
          publication={configuration.publication}
          features={footerFeatures}
          staffPageEnabled={staffPageEnabled}
          easterEggEnabled={configuration.easterEgg.enabled}
        />
      )}
      </div>
    </PublicPwaShell>
  );
}
