"use client";

import { useCallback, useRef, useState } from "react";
import { boardCheck, changesType, LINES, replayMisprint, swap, WIDTH, type MisprintMove, type MisprintPuzzle } from "@/games/misprint/engine";
import type { Progress } from "@/components/games/use-play";

export type PublicMisprint = MisprintPuzzle & { check: number };
export function swapsFrom(puzzle: MisprintPuzzle, progress: Progress): MisprintMove[] { const moves = Array.isArray(progress.moves) ? (progress.moves as MisprintMove[]) : []; try { return moves.length <= puzzle.budget && replayMisprint(puzzle.start, moves) ? moves : []; } catch { return []; } }

export function MisprintBoard({ puzzle, initial, locked, answer, onChange, onSolved, hint }: { puzzle: PublicMisprint; initial: Progress; locked: boolean; answer?: string[]; onChange: (progress: Progress) => void; onSolved: (moves: MisprintMove[]) => void; hint?: (moves: MisprintMove[]) => Promise<Record<string, unknown> | null> }) {
  const [moves, setMoves] = useState<MisprintMove[]>(() => swapsFrom(puzzle, initial)), [held, setHeld] = useState<{ row: number; column: number } | null>(null), [cursor, setCursor] = useState({ row: 0, column: 0 }), [said, setSaid] = useState(""), [marked, setMarked] = useState<{ row: number; column: number } | null>(null), [showing, setShowing] = useState(false);
  const latest = useRef(moves), grid = useRef<HTMLDivElement>(null), press = useRef<{ row: number; column: number; y: number } | null>(null), skip = useRef(false);
  const own = replayMisprint(puzzle.start, moves)!, lines = showing && answer ? answer : own, left = puzzle.budget - moves.length, last = moves.at(-1);

  const exchange = useCallback((column: number, a: number, b: number) => {
    if (locked) return;
    const now = replayMisprint(puzzle.start, latest.current)!, move = { column, a: Math.min(a, b), b: Math.max(a, b) };
    setHeld(null); setMarked(null);
    if (!changesType(now, move)) { setSaid("Those two letters are the same, so nothing changed."); return; }
    if (latest.current.length >= puzzle.budget) { setSaid("No swaps left. Undo one, or show the answer."); return; }
    const list = [...latest.current, move], next = swap(now, move); latest.current = list; setMoves(list); onChange({ moves: list });
    setSaid(`Line ${move.a + 1} is now ${[...next[move.a]].join(" ")}. Line ${move.b + 1} is now ${[...next[move.b]].join(" ")}.`);
    if (boardCheck(next) === puzzle.check) onSolved(list);
  }, [locked, onChange, onSolved, puzzle]);
  function choose(row: number, column: number) {
    if (locked) return; setCursor({ row, column });
    if (!held) { setHeld({ row, column }); setSaid(`${lines[row][column]} lifted from line ${row + 1}. Choose another letter in the same column.`); }
    else if (held.column !== column) { setHeld({ row, column }); setSaid(`${lines[row][column]} lifted from line ${row + 1} instead.`); }
    else if (held.row === row) { setHeld(null); setSaid("Put back."); } else exchange(column, held.row, row);
  }
  const undo = () => { if (locked || !latest.current.length) return; const list = latest.current.slice(0, -1); latest.current = list; setMoves(list); setHeld(null); onChange({ moves: list }); setSaid("Last swap undone."); };
  function keys(event: React.KeyboardEvent) {
    const step = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, [number, number]>)[event.key];
    if (step) { event.preventDefault(); const next = { row: Math.min(LINES - 1, Math.max(0, cursor.row + step[0])), column: held ? cursor.column : Math.min(WIDTH - 1, Math.max(0, cursor.column + step[1])) }; setCursor(next); grid.current?.querySelector<HTMLElement>(`[data-at="${next.row}-${next.column}"]`)?.focus(); }
    else if (event.key === "Escape" && held) { setHeld(null); setSaid("Put back."); } else if (event.key.toLowerCase() === "u" && !event.metaKey && !event.ctrlKey) undo();
  }
  function release(event: React.PointerEvent) {
    const from = press.current; press.current = null; if (!from || locked) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-at]"), row = target ? Number(target.dataset.at!.split("-")[0]) : from.row;
    if (Math.abs(event.clientY - from.y) > 24 && row !== from.row) { skip.current = true; exchange(from.column, from.row, row); window.setTimeout(() => { skip.current = false; }, 60); }
  }
  async function askHint() { const found = await hint?.(latest.current); if (found && typeof found.row === "number" && typeof found.column === "number") { setMarked({ row: found.row, column: found.column }); setSaid(`Line ${found.row + 1} needs ${found.letter} in place ${found.column + 1}.`); } }
  const corrected = (row: number, column: number) => last?.column === column && (last.a === row || last.b === row);
  return (
    <div className="mp" onKeyDown={keys}>
      <div className="mp__forme" role="grid" aria-label="Four lines of type. Arrow keys move, Enter lifts a letter, Enter again swaps it." ref={grid}>
        {lines.map((line, row) => (
          <div className="mp__line" role="row" key={row}>
            <p className="mp__clue" role="rowheader" id={`clue-${row}`}><span aria-hidden="true">{row + 1}</span>{puzzle.clues[row]}</p>
            <div className="mp__type" role="presentation">{[...line].map((letter, column) => { const isHeld = held?.row === row && held.column === column; return <div role="gridcell" key={column}><button type="button" data-at={`${row}-${column}`} tabIndex={cursor.row === row && cursor.column === column ? 0 : -1} aria-pressed={isHeld} aria-disabled={locked} aria-label={`${letter}, line ${row + 1}, place ${column + 1}`} className={`mp__sort${isHeld ? " is-held" : ""}${held && !isHeld && held.column === column ? " is-open" : ""}${held && held.column !== column ? " is-away" : ""}${corrected(row, column) && !showing ? " is-corrected" : ""}${marked?.row === row && marked.column === column ? " is-marked" : ""}`} onFocus={() => setCursor({ row, column })} onPointerDown={(event) => { if (event.button) return; press.current = { row, column, y: event.clientY }; if (event.pointerType !== "mouse") event.currentTarget.releasePointerCapture?.(event.pointerId); }} onPointerUp={release} onClick={() => { if (!skip.current) choose(row, column); }}><span key={`${letter}${moves.length}`}>{letter}</span></button></div>; })}</div>
          </div>
        ))}
      </div>
      <div className="mp__side">
        <p className="mp__count"><strong>{left}</strong> {left === 1 ? "swap" : "swaps"} left <span>Fewest possible: {puzzle.par}. Used: {moves.length}.</span></p>
        <div className="mp__strokes" aria-hidden="true">{Array.from({ length: puzzle.budget }, (_, index) => <i key={index} className={index < moves.length ? "is-used" : ""} />)}</div>
        <div className="game-actions"><button type="button" disabled={locked || !moves.length} onClick={undo}>Undo</button><button type="button" disabled={locked || !moves.length} onClick={() => { latest.current = []; setMoves([]); setHeld(null); onChange({ moves: [] }); setSaid("Back to the start."); }}>Start over</button>{hint ? <button type="button" disabled={locked} onClick={() => void askHint()}>Hint</button> : null}{answer ? <button type="button" aria-pressed={showing} onClick={() => setShowing((value) => !value)}>{showing ? "Show my lines" : "Show the answer"}</button> : null}</div>
        <p className="game-said" role="status">{said || (left === 0 && !locked ? "No swaps left. Undo one, or show the answer." : "")}</p>
      </div>
    </div>
  );
}
