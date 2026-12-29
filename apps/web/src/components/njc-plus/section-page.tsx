import { notFound } from "next/navigation";
import { Band } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { isNjcPlusFeatureEnabled, type NjcPlusChildFlag } from "@/lib/feature-flags";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadPlusCatalog, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import type { PlusItem } from "@/lib/njc-plus-item";

export type PlusSectionGroup = { title: string; kinds: readonly string[] };

/** A destination built from one or more groups of titles. A lone group needs no second heading. */
export async function NjcPlusSectionPage({ title, intro, groups, feature, preview, filter, empty }: {
  title: string;
  intro?: string;
  groups: readonly PlusSectionGroup[];
  feature?: NjcPlusChildFlag | readonly NjcPlusChildFlag[];
  preview?: string;
  filter?: (item: PlusItem) => boolean;
  empty: string;
}) {
  const features = !feature ? [] : typeof feature === "string" ? [feature] : feature;
  const surface = await resolveNjcPlusSurface({ preview });
  if (!surface.available) redirectUnavailableNjcPlus();
  const open = !features.length || surface.studioPreview ||
    (await Promise.all(features.map(isNjcPlusFeatureEnabled))).some(Boolean) ||
    features.some((item) => surface.betaFeatureKeys.includes(item));
  if (!open) notFound();
  const [catalog, progress] = await Promise.all([loadPlusCatalog(surface), loadPlusProgress()]);
  const filled = groups
    .map((group) => ({ ...group, items: catalog.titles.filter((item) => group.kinds.includes(item.kind) && (!filter || filter(item))) }))
    .filter((group) => group.items.length);
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>{title}</h1>{intro ? <p>{intro}</p> : null}</header>
        {filled.length === 1
          ? <Band title={groups.length > 1 ? filled[0]!.title : `All ${title.toLowerCase()}`} items={filled[0]!.items} studioPreview={surface.studioPreview} progress={progress} />
          : filled.map((group, index) => <Band key={group.title} title={group.title} form={index && group.items.length < 3 && group.items[0]!.format === "video" ? "row" : undefined} items={group.items} studioPreview={surface.studioPreview} progress={progress} />)}
        {!filled.length ? <p className="plus-none">{empty}</p> : null}
      </main>
    </>
  );
}
