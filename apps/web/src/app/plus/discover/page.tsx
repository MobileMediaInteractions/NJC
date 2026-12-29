import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import Link from "next/link";
import { Frames } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadComingSoon, loadPlusCatalog, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { plusBands, plusHref } from "@/lib/njc-plus-item";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const generateMetadata = async () => plusMetadata("discover", await isNjcPlusPublicEnabled());

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ preview?: string; subject?: string }> }) {
  const { preview, subject } = await searchParams;
  const surface = await resolveNjcPlusSurface({ preview });
  if (!surface.available) redirectUnavailableNjcPlus();
  const [catalog, progress, coming] = await Promise.all([loadPlusCatalog(surface), loadPlusProgress(), loadComingSoon(surface)]);
  const link = (path: string) => plusHref(path, surface.studioPreview);
  const shelves = [
    { title: "Originals", href: "/plus/originals", count: catalog.titles.filter((item) => item.isOriginal).length },
    ...plusBands.map((band) => ({ title: band.title, href: band.href as string, count: catalog.titles.filter((item) => (band.kinds as readonly string[]).includes(item.kind)).length })),
    { title: "Coming soon", href: "/plus/coming-soon", count: coming.length },
  ].filter((shelf) => shelf.count);
  const subjects = [...catalog.titles.reduce((counts, item) => { for (const name of item.categories) counts.set(name, (counts.get(name) ?? 0) + 1); return counts; }, new Map<string, number>())]
    .toSorted((left, right) => right[1] - left[1] || left[0].localeCompare(right[0])).slice(0, 24);
  const chosen = subjects.find(([name]) => name === subject)?.[0];
  const items = chosen ? catalog.titles.filter((item) => item.categories.includes(chosen)) : catalog.titles;
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>Discover</h1></header>
        {shelves.length ? <nav className="shelves" aria-label="Browse by type"><ul>{shelves.map((shelf) => <li key={shelf.title}><Link href={link(shelf.href)}>{shelf.title} <span>{shelf.count}</span></Link></li>)}</ul></nav> : null}
        {subjects.length > 1 ? <nav className="subjects" aria-label="Browse by subject"><Link href={link("/plus/discover")} aria-current={chosen ? undefined : "true"} scroll={false}>Every subject</Link>{subjects.map(([name]) => <Link key={name} href={link(`/plus/discover?subject=${encodeURIComponent(name)}`)} aria-current={name === chosen ? "true" : undefined} scroll={false}>{name}</Link>)}</nav> : null}
        <section className="band"><header><h2>{chosen ?? "Everything, newest first"}</h2></header>{items.length ? <Frames items={items} studioPreview={surface.studioPreview} progress={progress} /> : <p className="plus-none">Nothing has been published yet.</p>}</section>
      </main>
    </>
  );
}
