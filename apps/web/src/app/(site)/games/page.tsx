import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameArt } from "@/components/games/art-image";
import { cover, wordmark } from "@/games/art/art";
import { editionDay, longDay } from "@/games/calendar";
import { gameIds, gamePath, games } from "@/games/registry";
import { outcome, sentence, type GameScore } from "@/games/score";
import { gameStreak, history } from "@/lib/games/plays";
import { gamesHubMetadata } from "@/lib/games/previews";
import { readPlayer } from "@/lib/games/request";
import { getGameSettings } from "@/lib/games/settings";
import { listings } from "@/lib/store/service";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> { return (await getGameSettings()).settings.open ? gamesHubMetadata() : {}; }

export default async function GamesPage() {
  const { settings } = await getGameSettings();
  if (!settings.open) notFound();
  const player = await readPlayer(false), [plays, all] = await Promise.all([history(player), gameStreak(null, player)]), today = editionDay();
  const store = await listings();
  const visible = gameIds.filter((game) => settings.games[game].visible);
  return (
    <div className="games games-hub">
      <header className="games-hub__head"><h1><span className="sr-only">Courier Games</span><GameArt svg={wordmark("games", "light")} className="games-only-light" /><GameArt svg={wordmark("games", "dark")} className="games-only-dark" /></h1><p>{longDay(today)}. A new set every midnight.{all.current > 1 ? ` You’ve played ${all.current} days in a row.` : ""}</p></header>
      <ul className="games-doors">
        {visible.map((game) => { const mine = plays.find((play) => play.game === game && play.date === today), score = mine?.score as GameScore | null | undefined; return (
          <li key={game} className={`games-door games-door--${game}`}><Link href={gamePath(game)}>
            <GameArt svg={cover(game, 800, 920, `door${game}`)} className="games-door__art" />
            <span className="games-door__name"><GameArt svg={wordmark(game, game === "alibi" ? "dark" : "light")} label={games[game].name} /></span>
            <span className="games-door__goal">{games[game].goal}</span>
            <span className="games-door__go"><strong>{score ? sentence(outcome(score)) : mine ? "Keep going" : "Play"}</strong>{score ? "See your result" : games[game].minutes}</span>
          </Link></li>); })}
      </ul>
      <nav className="games-hub__more" aria-label="More games"><ul>{store.length ? <li><Link href="/games/store">The game store</Link><span>Full-length games you play in your browser</span></li> : null}<li><Link href="/games/you">Your games</Link><span>Statistics, prints, achievements and rewards</span></li>{visible.map((game) => <li key={game}><Link href={`${gamePath(game)}/archive`}>Past {games[game].name} puzzles</Link><span>Or <Link href={`${gamePath(game)}/practice`}>practice</Link>, as many as you like</span></li>)}</ul></nav>
    </div>
  );
}
