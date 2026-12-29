import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import { and, desc, ilike, or, sql } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent } from "@harborline/backend/schema";
import { Frames } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { resolveNjcPlusSurface, visiblePremiumContent } from "@/lib/njc-plus";
import { loadPlusCatalog, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const generateMetadata = async () => plusMetadata("search", await isNjcPlusPublicEnabled());

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; preview?: string }> }) {
  const { q = "", preview } = await searchParams;
  const surface = await resolveNjcPlusSurface({ preview, feature: "njc_plus_search" });
  if (!surface.available) redirectUnavailableNjcPlus();
  const query = q.trim().slice(0, 120);
  const [catalog, progress, matches] = await Promise.all([loadPlusCatalog(surface), loadPlusProgress(), find(query, surface.studioPreview)]);
  const items = matches.flatMap((id) => catalog.byId.get(id) ?? []);
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head">
          <h1>Search</h1>
          <form className="plus-search" role="search">
            <label className="sr-only" htmlFor="plus-q">Search NJC+</label>
            <input id="plus-q" name="q" type="search" defaultValue={query} placeholder="A title, a person or a phrase someone said" autoComplete="off" />
            {surface.studioPreview ? <input type="hidden" name="preview" value="studio" /> : null}
            <button className="plus-button">Search</button>
          </form>
        </header>
        {query ? <section className="band"><header><h2>{items.length ? `${items.length} ${items.length === 1 ? "result" : "results"} for “${query}”` : `Nothing matches “${query}”`}</h2></header>{items.length ? <Frames items={items} studioPreview={surface.studioPreview} progress={progress} /> : <p className="plus-none">Try fewer words, or a different spelling.</p>}</section>
          : <section className="band"><header><h2>New on NJC+</h2></header><Frames items={catalog.titles.slice(0, 6)} studioPreview={surface.studioPreview} progress={progress} /></section>}
      </main>
    </>
  );
}

async function find(query: string, everything: boolean) {
  if (!query || !hasDatabase()) return [];
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await getDb().select({ id: premiumContent.id }).from(premiumContent).where(and(
    everything ? undefined : visiblePremiumContent(),
    or(ilike(premiumContent.title, pattern), ilike(premiumContent.summary, pattern), ilike(premiumContent.transcript, pattern), sql`${premiumContent.presentation}->>'credits' ilike ${pattern}`, sql`${premiumContent.tags}::text ilike ${pattern}`),
  )).orderBy(desc(ilike(premiumContent.title, pattern)), desc(premiumContent.publishedAt)).limit(100);
  return rows.map((row) => row.id);
}
