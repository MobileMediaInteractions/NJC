"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlibiBoard } from "@/components/games/alibi-board";
import { count } from "@/components/games/measure";
import { MisprintBoard, type PublicMisprint } from "@/components/games/misprint-board";
import { movesFrom, OverprintBoard } from "@/components/games/overprint-board";
import { ShareGame } from "@/components/games/share-game";
import { usePlay } from "@/components/games/use-play";
import type { AlibiCase, Conflict } from "@/games/alibi/engine";
import type { OverprintPuzzle, Placement } from "@/games/overprint/engine";
import { gamePath, games, type GameId } from "@/games/registry";
import { detail, outcome, sentence, type GameScore } from "@/games/score";

export type PlayerEdition = { game: GameId; key: string; number: number | null; title: string | null; revision: number; definition: Record<string, unknown>; url: string };
const TRIES = 3;

function Until({ at }: { at: string }) {
  const [text, setText] = useState("");
  useEffect(() => { const tell = () => { const minutes = Math.max(0, Math.ceil((Date.parse(at) - Date.now()) / 60_000)), hours = Math.floor(minutes / 60); setText(minutes ? `The next one opens in ${hours ? `${hours} hr ` : ""}${minutes % 60} min.` : "The next one is open."); }; tell(); const timer = window.setInterval(tell, 30_000); return () => window.clearInterval(timer); }, [at]);
  return <>{text}</>;
}
export function GamePlayer({ edition, hintsOn, invited, nextAt, isToday, cardVersion, others }: { edition: PlayerEdition; hintsOn: boolean; invited: boolean; nextAt: string; isToday: boolean; cardVersion: string; others: GameId[] }) {
  const { game } = edition, play = usePlay(game, edition.key, edition.revision, invited), done = play.finished, result = useRef<HTMLDivElement>(null), [share, setShare] = useState<"challenge" | "result" | null>(null), [leaving, setLeaving] = useState(false);
  const { finish, giveUp, hint } = play;
  useEffect(() => { if (done && play.fresh) result.current?.focus({ preventScroll: false }); }, [done, play.fresh]);
  const openShare = (mode: "challenge" | "result") => { setShare(mode); count(game, "share_open"); };
  const solved = useCallback((moves: unknown[]) => { void finish({ moves }); }, [finish]);
  const latest = useRef<Record<string, unknown>>({}), { save } = play;
  const change = useCallback((progress: Record<string, unknown>) => { latest.current = progress; save(progress); }, [save]);
  const key = `${play.ready}`, locked = !play.ready || Boolean(done), overprint = edition.definition as unknown as OverprintPuzzle;
  const answer = done?.answer ?? undefined;
  const placements = useMemo(() => (game === "overprint" && answer ? (answer.placements as Placement[]) : undefined), [answer, game]);
  async function stop() {
    const progress = Object.keys(latest.current).length ? latest.current : play.progress; setLeaving(false);
    await giveUp(game === "alibi" ? { examined: progress.opened ?? [] } : { moves: game === "overprint" ? movesFrom(overprint, progress) : progress.moves ?? [] });
  }
  return (
    <div className={`play play--${game}`} data-ready={play.ready}>
      {play.notice ? <p className="play__notice" role="status">{play.notice}</p> : null}
      {done ? (
        <div className="play__result" ref={result} tabIndex={-1} aria-labelledby="play-result">
          <h2 id="play-result">{sentence(outcome(done.score))}</h2>
          <p className="play__detail">{sentence(detail(done.score))}.{done.streak && done.streak.current > 1 ? ` ${done.streak.current} days in a row.` : ""}</p>
          {done.earned.length ? <p className="play__earned">You earned {done.earned.reduce((sum, item) => sum + item.xp, 0)} experience{done.earned.some((item) => item.picas) ? ` and ${done.earned.reduce((sum, item) => sum + item.picas, 0)} Picas` : ""}. <Link href="/games/you">See your games</Link></p> : null}
          <div className="game-actions"><button type="button" className="is-main" aria-expanded={share === "challenge"} onClick={() => openShare("challenge")}>Challenge a friend</button><button type="button" aria-expanded={share === "result"} onClick={() => openShare("result")}>Share my result</button></div>
          {share ? <ShareGame key={share} game={game} edition={edition.key} number={edition.number} title={edition.title} url={edition.url} cardVersion={cardVersion} score={done.score as GameScore} start={share} /> : null}
          <p className="play__next">{isToday ? <Until at={nextAt} /> : <Link href={gamePath(game)}>Play today’s {games[game].name}</Link>} {others.map((other, index) => <span key={other}>{index ? " or " : "Try "}<Link href={gamePath(other)}>{games[other].name}</Link></span>)}, or <Link href={`${gamePath(game)}/practice`}>practice</Link>.</p>
          {!play.signedIn ? <p className="play__keep">This result is kept in this browser. <Link href="/sign-in?redirect_url=/games/you">Sign in</Link> to keep it everywhere and collect rewards.</p> : null}
        </div>
      ) : null}
      {game === "overprint" ? <OverprintBoard key={key} inkSet={play.inkSet} puzzle={overprint} initial={play.progress} locked={locked} solution={placements} onChange={change} onSolved={solved} hint={hintsOn && !done ? hint : undefined} />
        : game === "misprint" ? <MisprintBoard key={key} puzzle={edition.definition as unknown as PublicMisprint} initial={play.progress} locked={locked} answer={answer?.words as string[] | undefined} onChange={change} onSolved={solved} hint={hintsOn && !done ? hint : undefined} />
        : <AlibiBoard key={key} game={edition.definition as unknown as AlibiCase} initial={play.progress} locked={locked} attempts={play.attempts} tries={TRIES} busy={play.busy} answer={answer as { statement: string; ending: string; reasons: Conflict[] } | undefined} onChange={change} onClose={async (body) => (await finish(body))?.verdict ?? null} hint={hintsOn && !done ? () => hint() : undefined} />}
      {play.ready && !done ? <div className="play__foot">{leaving ? <p>Show the answer? This puzzle will be recorded as not finished. <button type="button" onClick={() => void stop()}>Show the answer</button> <button type="button" onClick={() => setLeaving(false)}>Keep playing</button></p> : <button type="button" onClick={() => setLeaving(true)}>Show the answer</button>}<button type="button" aria-expanded={Boolean(share)} onClick={() => (share ? setShare(null) : openShare("challenge"))}>Challenge a friend</button></div> : null}
      {!done && share ? <ShareGame game={game} edition={edition.key} number={edition.number} title={edition.title} url={edition.url} cardVersion={cardVersion} score={null} start="challenge" /> : null}
    </div>
  );
}
