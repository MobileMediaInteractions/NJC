import type { Metadata } from "next";
import { PracticePlayer } from "@/components/games/practice-player";
import { GameName } from "@/components/games/edition-page";
import { gamePath, games } from "@/games/registry";
import { openGame } from "@/lib/games/pages";
import { gamesHubMetadata } from "@/lib/games/previews";

type Props = { params: Promise<{ game: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { game } = await openGame((await params).game); return gamesHubMetadata(`${gamePath(game)}/practice`, `Practice ${games[game].name}`, `${games[game].goal} Unlimited practice puzzles.`); }
export default async function PracticePage({ params }: Props) {
  const { game } = await openGame((await params).game);
  return <div className="games games-play"><header className="games-play__head"><h1><span className="sr-only">Practice {games[game].name}</span><GameName game={game} /></h1><p className="games-play__goal">{games[game].goal}</p></header><PracticePlayer game={game} /></div>;
}
