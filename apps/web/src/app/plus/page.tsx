import { Band } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { Dial } from "@/components/njc-plus/dial";
import { getOptionalAccountId } from "@/lib/auth";
import { getPremiumHomepage, resolveNjcPlusSurface } from "@/lib/njc-plus";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { loadComingSoon, loadPlusCatalog, loadPlusList, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { composePlusHome } from "@/lib/njc-plus-home";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const generateMetadata = async () => plusMetadata("home", await isNjcPlusPublicEnabled());

export default async function NjcPlusHome({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const surface = await resolveNjcPlusSurface({ preview: (await searchParams).preview });
  if (!surface.available) redirectUnavailableNjcPlus();
  const [catalog, modules, progress, savedIds, comingSoon, accountId] = await Promise.all([
    loadPlusCatalog(surface), getPremiumHomepage(surface.studioPreview), loadPlusProgress(), loadPlusList(), loadComingSoon(surface), getOptionalAccountId(),
  ]);
  const home = composePlusHome({ catalog, modules, progress, comingSoon });
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content">
        {home.stations.length
          ? <Dial items={home.stations} savedIds={savedIds} canSave={Boolean(accountId)} studioPreview={surface.studioPreview} fallbackArt={njcPlusAssets.signalField} />
          : <section className="plus-page__head"><h1>Nothing is showing yet</h1><p>{surface.studioPreview ? "Publish a title in NJC+ Studio and it will appear here." : "The first NJC+ titles are still being made. Check back soon."}</p></section>}
        {home.bands.map(({ key, ...band }) => <Band key={key} {...band} studioPreview={surface.studioPreview} progress={progress} />)}
      </main>
    </>
  );
}
