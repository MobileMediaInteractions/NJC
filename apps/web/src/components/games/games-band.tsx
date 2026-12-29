import Link from "next/link";
import { GameArt } from "@/components/games/art-image";
import { cover, wordmark } from "@/games/art/art";
import { gameIds, gamePath, games } from "@/games/registry";
import { getGameSettings } from "@/lib/games/settings";

/** The homepage way in. Staff can switch it off in Games Studio without touching the games. */
export async function GamesBand() {
  const { settings } = await getGameSettings(), visible = gameIds.filter((game) => settings.games[game].visible);
  if (!settings.open || !settings.onHomepage || !visible.length) return null;
  return (
    <section className="games-band" aria-labelledby="games-band-title">
      <h2 id="games-band-title"><Link href="/games"><span className="sr-only">Courier Games</span><GameArt svg={wordmark("games", "light")} className="games-only-light" /><GameArt svg={wordmark("games", "dark")} className="games-only-dark" /></Link></h2>
      <p>Three new puzzles every day</p>
      <ul>{visible.map((game) => <li key={game} className={`games-door--${game}`}><Link href={gamePath(game)}><GameArt svg={cover(game, 600, 300, `band${game}`)} /><span className="games-band__name"><GameArt svg={wordmark(game, game === "alibi" ? "dark" : "light")} label={games[game].name} /></span><span>{games[game].invite}</span></Link></li>)}</ul>
    </section>
  );
}
