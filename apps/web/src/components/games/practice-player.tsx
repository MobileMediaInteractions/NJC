"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlibiBoard } from "@/components/games/alibi-board";
import { count } from "@/components/games/measure";
import { MisprintBoard, type PublicMisprint } from "@/components/games/misprint-board";
import { OverprintBoard } from "@/components/games/overprint-board";
import { conflicts, judge, type AlibiAnswer, type AlibiCase } from "@/games/alibi/engine";
import { boardCheck } from "@/games/misprint/engine";
import type { OverprintPuzzle, Placement } from "@/games/overprint/engine";
import { difficulties, difficultyNames, gamePath, games, type GameDifficulty, type GameId } from "@/games/registry";

type Puzzle = { id: string; definition: Record<string, unknown>; answer: Record<string, unknown>; solution?: Placement[] };
const none = () => {};

/** Practice happens entirely in the browser. Nothing is recorded or rewarded. */
export function PracticePlayer({ game }: { game: GameId }) {
  const [level, setLevel] = useState<GameDifficulty>("gentle"), [round, setRound] = useState(0), [puzzle, setPuzzle] = useState<Puzzle | null>(null), [end, setEnd] = useState<"" | "solved" | "shown">(""), [tries, setTries] = useState(0), [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const { makePuzzle } = await import("@/games/puzzles"), id = `${crypto.randomUUID()}`, made = makePuzzle(game, id, level);
      const solution = game === "overprint" ? (await import("@/games/overprint/solve")).solveOverprint(made.definition as unknown as OverprintPuzzle).best?.placements : undefined;
      if (live) { setPuzzle({ id, definition: made.definition, answer: made.answer, solution }); setEnd(""); setTries(0); setFailed(false); count(game, "practice"); }
    })().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [game, level, round]);
  const locked = Boolean(end), done = () => setEnd("solved"), alibi = puzzle?.definition as unknown as AlibiCase, secret = puzzle?.answer as unknown as AlibiAnswer;
  return (
    <div className={`play play--${game}`} data-ready={Boolean(puzzle)}>
      <div className="play__practice"><fieldset><legend>Difficulty</legend>{difficulties.map((value) => <label key={value}><input type="radio" name="level" checked={level === value} onChange={() => setLevel(value)} />{difficultyNames[value]}</label>)}</fieldset><button type="button" onClick={() => setRound((value) => value + 1)}>New puzzle</button><p>Practice isn’t recorded. <Link href={gamePath(game)}>Play today’s {games[game].name}</Link></p></div>
      {end ? <div className="play__result" role="status"><h2>{end === "solved" ? "Finished" : "Here’s the answer"}</h2><div className="game-actions"><button type="button" className="is-main" onClick={() => setRound((value) => value + 1)}>Another puzzle</button></div></div> : null}
      {failed ? <p>A puzzle couldn’t be made. <button type="button" onClick={() => setRound((value) => value + 1)}>Try again</button></p> : !puzzle ? <p>Setting up a puzzle.</p>
        : game === "overprint" ? <OverprintBoard key={puzzle.id} puzzle={puzzle.definition as unknown as OverprintPuzzle} initial={{}} locked={locked} solution={locked ? puzzle.solution : undefined} onChange={none} onSolved={done} />
        : game === "misprint" ? <MisprintBoard key={puzzle.id} puzzle={{ ...puzzle.definition, check: boardCheck(puzzle.answer.words as string[]) } as unknown as PublicMisprint} initial={{}} locked={locked} answer={locked ? (puzzle.answer.words as string[]) : undefined} onChange={none} onSolved={done} />
        : <AlibiBoard key={puzzle.id} game={alibi} initial={{}} locked={locked} attempts={tries} tries={3} busy={false} answer={locked ? { statement: secret.statement, ending: secret.ending, reasons: conflicts(alibi.map, alibi.statements.find((item) => item.id === secret.statement)!, alibi.exhibits) } : undefined} onChange={none} onClose={async (body) => { const verdict = judge(alibi, body.statement, body.exhibits), used = tries + 1; setTries(used); if (verdict.statement && verdict.evidence) done(); else if (used >= 3) setEnd("shown"); return { ...verdict, left: 3 - used }; }} />}
      {puzzle && !end ? <div className="play__foot"><button type="button" onClick={() => setEnd("shown")}>Show the answer</button></div> : null}
    </div>
  );
}
