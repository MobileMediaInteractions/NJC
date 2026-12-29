import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { HistoryList } from "@/components/njc-plus/history-list";
import { getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadPlusCatalog, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const surface = await resolveNjcPlusSurface();
  if (!surface.available) redirectUnavailableNjcPlus();
  if (!await getOptionalAccountId()) redirect("/sign-in?redirect_url=/plus/history");
  const [catalog, progress] = await Promise.all([loadPlusCatalog(surface), loadPlusProgress()]);
  const entries = [...progress].flatMap(([id, entry]) => { const item = catalog.byId.get(id); return item ? [{ item, progress: entry }] : []; });
  return (
    <>
      <NjcPlusHeader />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>History</h1><p>What you have watched and heard while signed in. Only you can see it.</p></header>
        <HistoryList entries={entries} />
      </main>
    </>
  );
}
