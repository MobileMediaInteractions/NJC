import type { Metadata } from "next";
import Link from "next/link";
import { GameArt } from "@/components/games/art-image";
import { Counter } from "@/components/store/counter";
import { cover } from "@/games/art/art";
import { gameIds, gamePath, games } from "@/games/registry";
import { getGameSettings } from "@/lib/games/settings";
import { readSave } from "@/lib/interactive/service";
import { listings, standingOf } from "@/lib/store/service";

/** A shared link shows the newest game. An empty store shows only its name. */
export async function generateMetadata(): Promise<Metadata> {
  const [first] = await listings(), title = "NJC Games", description = "Full-length games from The New Jersey Courier, played in your browser.";
  return { title: { absolute: title }, description, alternates: { canonical: "/games/store" }, openGraph: { title, description, url: "/games/store", ...(first ? { images: [{ url: first.about.art.wide, width: 1920, height: 1080, alt: first.about.art.alt }] } : {}) }, twitter: { card: "summary_large_image", title, description, ...(first ? { images: [first.about.art.wide] } : {}) } };
}
export default async function StorePage() {
  const [all, { settings }] = await Promise.all([listings(), getGameSettings()]), [first, ...rest] = all, who = first ? await standingOf(first) : null, save = first && who?.user ? await readSave(who.user, first.content.id) : null;
  const daily = settings.open ? gameIds.filter((game) => settings.games[game].visible) : [];
  return (
    <main id="main-content">
      {first && who ? <Counter one={first} who={who} started={Boolean(save?.save)} now={new Date().getTime()} link /> : <header className="store__empty"><h1>NJC Games</h1><p>The next full-length game isn’t out yet. The daily puzzles below are free every day.</p></header>}
      {rest.length ? <section className="store__more"><h2>More games</h2><ul>{rest.map((one) => <li key={one.content.id}><Link href={`/games/store/${one.content.slug}`}>{one.about.name}</Link><p>{one.about.line}</p></li>)}</ul></section> : null}
      {daily.length ? <section className="store__daily"><h2>New every midnight, always free</h2><ul>{daily.map((game) => <li key={game}><Link href={gamePath(game)}><GameArt svg={cover(game, 640, 480, `store${game}`)} /><strong>{games[game].name}</strong></Link><p>{games[game].goal}</p></li>)}</ul></section> : null}
    </main>
  );
}
