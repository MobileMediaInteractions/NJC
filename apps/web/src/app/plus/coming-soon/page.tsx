import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { plusMetadata } from "@/lib/social/pages";
import Image from "@/components/njc-plus/plus-image";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { ListButton } from "@/components/njc-plus/list-button";
import { getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadComingSoon, loadPlusList } from "@/lib/njc-plus-catalog";
import { plusKindName } from "@/lib/njc-plus-item";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import { siteConfig } from "@/lib/site";

export const generateMetadata = async () => plusMetadata("coming-soon", await isNjcPlusPublicEnabled());
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: siteConfig.timezone });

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
          <li key={item.id}>
            <p className="arrivals__when">{item.arrivesAt ? <time dateTime={item.arrivesAt}>{day.format(new Date(item.arrivesAt))}</time> : item.releaseNote ?? "Date to be announced"}</p>
            <div className="arrivals__what"><h2>{item.title}</h2><p className="dial__facts">{plusKindName(item.kind)}</p>{item.summary ? <p>{item.summary}</p> : null}<ListButton contentId={item.id} title={item.title} saved={saved.includes(item.id)} enabled={Boolean(accountId)} /></div>
            {item.image ? <div className="arrivals__art"><Image src={item.image} alt={item.imageAlt} fill sizes="(min-width: 60rem) 30rem, 100vw" /></div> : null}
          </li>
        ))}</ol> : <p className="plus-none">Nothing is announced right now.</p>}
      </main>
    </>
  );
}
