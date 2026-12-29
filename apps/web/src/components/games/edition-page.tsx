import Link from "next/link";
import { GameArt } from "@/components/games/art-image";
import { GamePlayer } from "@/components/games/game-player";
import { wordmark } from "@/games/art/art";
import { editionDay, longDay } from "@/games/calendar";
import { difficultyNames, editionPath, gamePath, games, type GameId } from "@/games/registry";
import { CARD_VERSION } from "@/lib/games/cards";
import { publicEdition, type EditionRow } from "@/lib/games/editions";
import { nextAt } from "@/lib/games/pages";
import { absolute } from "@/lib/social/metadata";

export const editionKey = (row: EditionRow) => row.slug ?? String(row.number);
export function GameName({ game }: { game: GameId }) { return <><GameArt svg={wordmark(game, "light")} className="games-only-light" /><GameArt svg={wordmark(game, "dark")} className="games-only-dark" /></>; }
export function EditionPage({ row, hints, others, invited }: { row: EditionRow; hints: boolean; others: GameId[]; invited: boolean }) {
  const edition = publicEdition(row), key = editionKey(row), today = row.editionDate === editionDay();
  return (
    <div className="games games-play">
      <header className="games-play__head">
        <h1><span className="sr-only">{games[edition.game].name} {row.number ? `number ${row.number}` : row.title}</span><GameName game={edition.game} /></h1>
        <p className="games-play__facts"><strong>{row.number ? `#${row.number}` : row.title}</strong>{row.editionDate ? <span>{today ? "Today" : longDay(row.editionDate)}</span> : <span>Special</span>}<span>{difficultyNames[edition.difficulty]}</span><Link href={`${gamePath(edition.game)}/archive`}>Past puzzles</Link><Link href="/games">All games</Link></p>
        <p className="games-play__goal">{games[edition.game].goal}</p>
      </header>
      <GamePlayer edition={{ game: edition.game, key, number: edition.number, title: edition.title, revision: edition.revision, definition: edition.definition, url: absolute(editionPath(edition.game, key)) }} hintsOn={hints} invited={invited} nextAt={nextAt()} isToday={today} cardVersion={CARD_VERSION} others={others} />
    </div>
  );
}
