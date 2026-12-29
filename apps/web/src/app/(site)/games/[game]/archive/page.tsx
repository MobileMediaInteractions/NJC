import type { Metadata } from "next";
import Link from "next/link";
import { GameName } from "@/components/games/edition-page";
import { longDay } from "@/games/calendar";
import { difficultyNames, editionPath, gamePath, games, type GameDifficulty } from "@/games/registry";
import { archive, specials } from "@/lib/games/editions";
import { openGame } from "@/lib/games/pages";
import { history } from "@/lib/games/plays";
import { gamesHubMetadata } from "@/lib/games/previews";
import { readPlayer } from "@/lib/games/request";
import { getGameSettings } from "@/lib/games/settings";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ game: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { game } = await openGame((await params).game); return gamesHubMetadata(`${gamePath(game)}/archive`, `Past ${games[game].name} puzzles`, `Every ${games[game].name} so far. ${games[game].invite}`); }

export default async function ArchivePage({ params }: Props) {
  const { game } = await openGame((await params).game), { settings } = await getGameSettings();
  const [rows, extra, played] = await Promise.all([archive(game, settings.freeArchiveDays), specials(game), readPlayer(false).then((player) => history(player))]);
  const state = new Map(played.filter((play) => play.game === game).map((play) => [play.slug ?? String(play.number), play.status])), word = (key: string) => ({ solved: "Finished", missed: "Not finished", playing: "Started" })[state.get(key) ?? ""] ?? "";
  return (
    <div className="games games-plain">
      <h1><span className="sr-only">Past {games[game].name} puzzles</span><GameName game={game} /></h1>
      <p className="games-plain__lead">Every past puzzle, as it ran. Old puzzles count in your statistics but not in your streak.</p>
      {extra.length ? <section><h2>Specials</h2><ul className="games-list">{extra.map((item) => item.slug ? <li key={item.slug}><Link href={editionPath(game, item.slug)}><strong>{item.title}</strong><span>{difficultyNames[item.difficulty as GameDifficulty]}</span><span>{word(item.slug)}</span></Link></li> : null)}</ul></section> : null}
      <section><h2>Daily puzzles</h2><ul className="games-list">{rows.map((row) => <li key={row.number}><Link href={editionPath(game, row.number!)}><strong>#{row.number}</strong><span>{longDay(row.date!)}</span><span>{difficultyNames[row.difficulty as GameDifficulty]}</span><span>{word(String(row.number))}</span></Link></li>)}</ul></section>
      <p><Link href={`${gamePath(game)}/practice`}>Practice {games[game].name}</Link>, as many as you like.</p>
    </div>
  );
}
