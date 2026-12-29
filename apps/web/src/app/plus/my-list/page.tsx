import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Band, Frames } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadComingSoon, loadPlusCatalog, loadPlusList, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const metadata: Metadata = { title: "My List" };

export default async function MyListPage() {
  const surface = await resolveNjcPlusSurface();
  if (!surface.available) redirectUnavailableNjcPlus();
  if (!await getOptionalAccountId()) redirect("/sign-in?redirect_url=/plus/my-list");
  const [catalog, ids, progress, coming] = await Promise.all([loadPlusCatalog(surface), loadPlusList(), loadPlusProgress(), loadComingSoon(surface)]);
  const items = ids.flatMap((id) => catalog.byId.get(id) ?? []);
  const waiting = coming.filter((item) => ids.includes(item.id));
  return (
    <>
      <NjcPlusHeader />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>My List</h1></header>
        {items.length ? <Frames items={items} studioPreview={false} progress={progress} /> : null}
        <Band title="Not out yet" items={waiting} studioPreview={false} />
        {!items.length && !waiting.length ? <p className="plus-none">Your list is empty. Use “Add to My List” on any title to keep it here.</p> : null}
      </main>
    </>
  );
}
