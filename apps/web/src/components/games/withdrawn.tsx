import Link from "next/link";
import { GameName } from "@/components/games/edition-page";
import { gamePath, games, type GameId } from "@/games/registry";

export function WithdrawnPage({ game }: { game: GameId }) {
  return <div className="games games-plain"><h1><span className="sr-only">{games[game].name}</span><GameName game={game} /></h1><h2>This puzzle was withdrawn</h2><p>We found a problem with it. Finished results still count, and nobody’s streak is broken.</p><p><Link href={`${gamePath(game)}/practice`}>Play a practice puzzle</Link> or <Link href="/games">see the other games</Link>.</p></div>;
}
