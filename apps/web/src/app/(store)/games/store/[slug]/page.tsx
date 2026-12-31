import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Counter } from "@/components/store/counter";
import { readSave } from "@/lib/interactive/service";
import { findListing, standingOf } from "@/lib/store/service";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const one = await findListing((await params).slug); if (!one) return {}; const { about, content } = one, title = `${about.name}, ${about.part}`;
  return { title, description: about.line, alternates: { canonical: `/games/store/${content.slug}` }, openGraph: { title, description: about.line, images: [{ url: about.art.wide, width: 1920, height: 1080, alt: about.art.alt }] }, twitter: { card: "summary_large_image", title, description: about.line, images: [about.art.wide] } };
}
export default async function StoreGamePage({ params }: Props) {
  const one = await findListing((await params).slug); if (!one) notFound();
  const who = await standingOf(one), save = who.user ? await readSave(who.user, one.content.id) : null, { about } = one, [lead, ...stills] = about.stills;
  return (
    <main id="main-content">
      <Counter one={one} who={who} started={Boolean(save?.save)} now={new Date().getTime()} />
      {about.trailer ? (
        <section className="trailer" id="trailer" aria-labelledby="trailer-name">
          <h2 id="trailer-name">Trailer</h2>
          <video controls preload="none" playsInline poster={about.trailer.poster} width={1920} height={1080} aria-describedby="trailer-about"><source src={about.trailer.src} type="video/mp4" /></video>
          <details id="trailer-about"><summary>Description of the trailer</summary><p>{about.trailer.about}</p></details>
        </section>
      ) : null}
      <div className="tale">
        <section className="tale__story"><h2>The story</h2>{about.about.map((text) => <p key={text}>{text}</p>)}</section>
        <aside className="tale__before"><h2>Before you play</h2>{about.before.map((text) => <p key={text}>{text}</p>)}{about.version ? <><h2>{about.version.name}</h2><p>{about.version.about}</p></> : null}</aside>
        {/* eslint-disable @next/next/no-img-element -- stills are already sized and light */}
        <img className="tale__lead" src={lead.src} alt={lead.alt} width={lead.width} height={lead.height} loading="lazy" />
        <section className="tale__doing"><h2>What you do</h2><dl>{about.doing.map(({ what, how }) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl></section>
        <div className="tale__stills">{stills.map((still) => <img key={still.src} src={still.src} alt={still.alt} width={still.width} height={still.height} loading="lazy" />)}</div>
        <section className="tale__facts"><h2>Good to know</h2><dl>{about.facts.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>
      </div>
    </main>
  );
}
