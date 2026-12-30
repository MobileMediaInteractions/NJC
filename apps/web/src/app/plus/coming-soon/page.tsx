import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import Link from "next/link";
import Image from "@/components/njc-plus/plus-image";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { HoverPreview } from "@/components/njc-plus/hover-preview";
import { ListButton } from "@/components/njc-plus/list-button";
import { getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadComingSoon, loadPlusList } from "@/lib/njc-plus-catalog";
import { plusAction, plusArrival, plusHref, plusKindName } from "@/lib/njc-plus-item";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const generateMetadata = async () => plusMetadata("coming-soon", await isNjcPlusPublicEnabled());

export default async function ComingSoonPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const surface = await resolveNjcPlusSurface({ preview: (await searchParams).preview });
  if (!surface.available) redirectUnavailableNjcPlus();
  const [items, saved, accountId] = await Promise.all([loadComingSoon(surface), loadPlusList(), getOptionalAccountId()]);
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>Coming soon</h1></header>
        {items.length ? <ol className="arrivals">{items.map((item) => (
          <li key={item.id} data-preview="">
            <p className="arrivals__when">{item.arrivesAt ? <time dateTime={item.arrivesAt}>{plusArrival(item)}</time> : plusArrival(item)}</p>
            <div className="arrivals__what"><h2><Link href={plusHref(`/plus/${item.slug}`, surface.studioPreview)}>{item.title}</Link></h2><p className="dial__facts">{plusKindName(item.kind)}</p>{item.summary ? <p>{item.summary}</p> : null}<div className="dial__actions"><Link className="plus-button" href={plusHref(`/plus/${item.slug}`, surface.studioPreview)}>{plusAction(item)}<span className="sr-only">: {item.title}</span></Link><ListButton contentId={item.id} title={item.title} saved={saved.includes(item.id)} enabled={Boolean(accountId)} /></div></div>
            {item.image ? <div className="arrivals__art"><Image src={item.image} alt={item.imageAlt} fill sizes="(min-width: 60rem) 30rem, 100vw" />{item.preview ? <HoverPreview src={item.preview} /> : null}</div> : null}
          </li>
        ))}</ol> : <p className="plus-none">Nothing is announced right now.</p>}
      </main>
    </>
  );
}
