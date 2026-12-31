import Link from "next/link";
import { AddToAccount } from "@/components/store/add-to-account";
import { Countdown } from "@/components/store/countdown";
import { Hand } from "@/components/store/hand";
import type { Listing, standingOf } from "@/lib/store/service";

const day = (at: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(at);
/** The game's picture with its name, the time left and the button, all of it in one window. */
export function Counter({ one, who, started, now, link = false }: { one: Listing; who: Awaited<ReturnType<typeof standingOf>>; started: boolean; now: number; /** On the store's front page the name leads to the game's own page. */ link?: boolean }) {
  const { about, content, window } = one, [first, second] = about.title, name = <><Hand text={first} weight={0.13} /><Hand text={second} /></>;
  return (
    <section className="counter" aria-labelledby={`name-${content.slug}`}>

      <picture><source media="(max-aspect-ratio: 1/1)" srcSet={about.art.tall} /><img src={about.art.wide} alt={about.art.alt} width={1920} height={1080} fetchPriority="high" /></picture>
      <div className="counter__desk">
        <div className="counter__name"><h1 id={`name-${content.slug}`}><span className="sr-only">{about.name}, {about.part}</span>{link ? <Link href={`/games/store/${content.slug}`} aria-label={`About ${about.name}`}>{name}</Link> : <span aria-hidden="true">{name}</span>}</h1><p>{about.part}. {about.line}{about.version ? ` This is an early version (${about.version.name}).` : null}</p>{about.trailer ? <Link className="counter__trailer" href={`/games/store/${content.slug}#trailer`}>Watch the trailer</Link> : null}</div>
        <div className="counter__time">
          {who.member ? <div className="count"><p>Included with your NJC+</p><span>{window.state === "open" ? `Free to everyone else until ${day(window.until!)}.` : "Yours for as long as you’re a member."}</span></div>
            : window.state === "open" ? <Countdown to={window.until!} now={now} label="Free to play without NJC+ for" words={`Free to play without NJC+ until ${day(window.until!)}.`} />
            : window.state === "before" ? <Countdown to={window.from!} now={now} label="Free to play in" words={`The free week starts ${day(window.from!)}.`} />
            : <div className="count"><p>Now part of NJC+</p><span>{who.owned ? "The free week has ended. Your place in the story is still kept." : "The free week has ended."}</span></div>}
        </div>
        <AddToAccount slug={content.slug} can={who.can} started={started} />
      </div>
    </section>
  );
}
