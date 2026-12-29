import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasDatabase } from "@harborline/backend/db";
import { GameArt } from "@/components/games/art-image";
import { GameName } from "@/components/games/edition-page";
import { resultMark } from "@/games/art/art";
import { longDay } from "@/games/calendar";
import { editionPath } from "@/games/registry";
import { detail, outcome, sentence } from "@/games/score";
import { editionLabel } from "@/games/share-text";
import { openGame } from "@/lib/games/pages";
import { readResultLink } from "@/lib/games/plays";
import { resultMetadata } from "@/lib/games/previews";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ token: string }> };
const load = async (params: Props["params"]) => { const { token } = await params; return { token, result: hasDatabase() ? await readResultLink(token) : null }; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token, result } = await load(params);
  return result ? resultMetadata(token, result.snapshot, result.edition) : { title: "Result not available", robots: { index: false, follow: false } };
}
export default async function ResultPage({ params }: Props) {
  const { result } = await load(params);
  if (!result) notFound();
  const { snapshot: { game, score, edition, finished }, edition: row } = result; await openGame(game);
  const art = resultMark(score.game === "overprint" ? { game: "overprint", solved: score.solved, over: Math.max(0, score.moves - score.par) } : score.game === "alibi" ? { game: "alibi", solved: score.solved, attempts: score.attempts, examined: score.examined } : { game: "misprint", solved: score.solved, strokes: score.strokes });
  return (
    <div className="games games-result">
      <GameArt svg={art} className="games-result__art" />
      <div><div className="games-result__name"><GameName game={game} /></div><p>{editionLabel({ game, number: row.number, title: row.title })}, finished {longDay(finished)}</p><h1>{sentence(outcome(score))}</h1><p className="games-result__detail">{sentence(detail(score))}.</p><p><Link className="games-button" href={`${editionPath(game, edition)}?from=friend`}>Play the same puzzle</Link></p></div>
    </div>
  );
}
