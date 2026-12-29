import { Band } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { Dial } from "@/components/njc-plus/dial";
import { getStudioUser } from "@/lib/auth";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { loadComingSoon, loadPlusCatalog } from "@/lib/njc-plus-catalog";
import { njcPlusInvitedBetaFeatures } from "@/lib/njc-plus-features";
import { plusFont } from "@/lib/njc-plus-font";
import { composePlusHome } from "@/lib/njc-plus-home";
import { plusHomeArrangement, plusHomeRunning } from "@/lib/njc-plus-home-modules";
import { canPublishStory } from "@/lib/story-workflow";
import "@/app/plus/plus.css";

/** The NJC+ home page with an unsaved arrangement, showing exactly what a beta tester with full access would see. */
export default async function PlusHomePreview({ searchParams }: { searchParams: Promise<{ draft?: string; at?: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer || !canPublishStory(viewer.role)) return <p>Sign in to Studio to preview the NJC+ home page.</p>;
  const { draft, at } = await searchParams;
  let value: unknown = [];
  try { value = JSON.parse(draft ?? "[]"); } catch { /* handled below */ }
  const parsed = plusHomeArrangement.safeParse(value);
  if (!parsed.success) return <p>This arrangement is incomplete. {parsed.error.issues[0]?.message}.</p>;
  const time = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : new Date();
  const surface = { studioPreview: false, betaFeatureKeys: [...njcPlusInvitedBetaFeatures] };
  const [catalog, comingSoon] = await Promise.all([loadPlusCatalog(surface), loadComingSoon(surface)]);
  const home = composePlusHome({ catalog, modules: plusHomeRunning(parsed.data, time), progress: new Map(), comingSoon });
  return (
    <div className={`njc-plus ${plusFont.variable}`} inert>
      <NjcPlusHeader as={njcPlusInvitedBetaFeatures} />
      <main>
        {home.stations.length
          ? <Dial items={home.stations} savedIds={[]} canSave studioPreview={false} fallbackArt={njcPlusAssets.signalField} />
          : <section className="plus-page__head"><h1>Nothing is showing yet</h1><p>Publish a title and it will appear here.</p></section>}
        {home.bands.map(({ key, ...band }) => <Band key={key} {...band} studioPreview={false} />)}
      </main>
    </div>
  );
}
