"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { platePath, plateTextures, registrationMark, textureDef } from "@/games/art/shapes";
import { applyMove, inkLayers, isPrinted, platePositions, replay, turned, type OverprintMove, type OverprintPuzzle, type Placement } from "@/games/overprint/engine";
import { inkSets, type InkSetId } from "@/games/inks";
import { games } from "@/games/registry";
import type { Progress } from "@/components/games/use-play";

const OverprintStage = dynamic(() => import("@/components/games/overprint-stage"), { ssr: false, loading: () => <p className="game-stage__wait">Lifting the plates.</p> });
const UNIT = 60, EDGE = 34, colors = games.overprint.colors;
const spoken: Record<OverprintMove["kind"], string> = { up: "up", down: "down", left: "left", right: "right", turn: "turned right", back: "turned left" };

export function movesFrom(puzzle: OverprintPuzzle, progress: Progress): OverprintMove[] { const moves = Array.isArray(progress.moves) ? (progress.moves as OverprintMove[]) : []; try { return replay(puzzle, moves) ? moves : []; } catch { return []; } }

export function OverprintBoard({ puzzle, initial, locked, solution, onChange, onSolved, hint, inkSet = "press" }: { inkSet?: InkSetId; puzzle: OverprintPuzzle; initial: Progress; locked: boolean; solution?: Placement[]; onChange: (progress: Progress) => void; onSolved: (moves: OverprintMove[]) => void; hint?: (moves: OverprintMove[]) => Promise<Record<string, unknown> | null> }) {
  const { inks, names: plateNames } = inkSets[inkSet];
  const [moves, setMoves] = useState<OverprintMove[]>(() => movesFrom(puzzle, initial)), [plate, setPlate] = useState(0), [said, setSaid] = useState(""), [lifted, setLifted] = useState(false), [noStage, setNoStage] = useState(false), [showing, setShowing] = useState(false);
  const own = useMemo(() => replay(puzzle, moves) ?? puzzle.start, [puzzle, moves]), placements = showing && solution ? solution : own;
  const layers = inkLayers(puzzle, placements), marks = new Set(puzzle.marks), met = puzzle.marks.filter((index) => layers[index] === 2).length, spare = layers.filter((value, index) => value > 1 && !marks.has(index)).length;
  const board = useRef<SVGSVGElement>(null), drag = useRef<{ plate: number; x: number; y: number; moved: boolean } | null>(null), side = puzzle.size * UNIT + EDGE * 2;
  const latest = useRef(moves);

  const play = useCallback((move: OverprintMove) => {
    if (locked) return false;
    const now = replay(puzzle, latest.current)!, next = applyMove(puzzle.plates[move.plate], now[move.plate], move.kind, puzzle.size);
    if (!next) { setSaid(`The ${plateNames[move.plate].toLowerCase()} plate is at the edge.`); return false; }
    const list = [...latest.current, move]; latest.current = list; setMoves(list); setShowing(false); onChange({ moves: list });
    const after = now.map((placement, index) => (index === move.plate ? next : placement)), count = inkLayers(puzzle, after);
    setSaid(`${plateNames[move.plate]} ${spoken[move.kind]}. ${puzzle.marks.filter((index) => count[index] === 2).length} of ${puzzle.marks.length} marks have two inks.`);
    if (isPrinted(puzzle, after)) onSolved(list);
    return true;
  }, [locked, onChange, onSolved, plateNames, puzzle]);
  const undo = useCallback(() => { if (locked || !latest.current.length) return; const list = latest.current.slice(0, -1); latest.current = list; setMoves(list); onChange({ moves: list }); setSaid("Last move undone."); }, [locked, onChange]);
  const reset = () => { if (locked) return; latest.current = []; setMoves([]); onChange({ moves: [] }); setSaid("Back to the start."); };

  function keys(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const arrow = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const)[event.key as "ArrowUp"];
    if (arrow) { event.preventDefault(); play({ plate, kind: arrow }); }
    else if (["1", "2", "3"].includes(event.key)) { setPlate(Number(event.key) - 1); setSaid(`${plateNames[Number(event.key) - 1]} plate chosen.`); }
    else if (event.key === "r") play({ plate, kind: "turn" }); else if (event.key === "R") play({ plate, kind: "back" });
    else if (event.key === "u" || event.key === "Backspace") { event.preventDefault(); undo(); }
  }
  const point = (event: { clientX: number; clientY: number }) => { const box = board.current!.getBoundingClientRect(), scale = side / box.width; return { x: ((event.clientX - box.left) * scale - EDGE) / UNIT, y: ((event.clientY - box.top) * scale - EDGE) / UNIT }; };
  function down(event: React.PointerEvent) {
    if (locked || showing || event.button) return;
    const { x, y } = point(event), index = Math.floor(y) * puzzle.size + Math.floor(x), under = puzzle.plates.flatMap((cells, at) => (platePositions(cells, placements[at], puzzle.size)?.includes(index) ? [at] : []));
    if (!under.length || x < 0 || x >= puzzle.size) return;
    // A tap where plates overlap moves on to the next plate, so nothing is ever out of reach.
    const chosen = under.includes(plate) ? plate : under[0];
    drag.current = { plate: chosen, x, y, moved: false }; setPlate(chosen); event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: React.PointerEvent) {
    const held = drag.current; if (!held) return;
    const { x, y } = point(event), dx = x - held.x, dy = y - held.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.6) return;
    const kind = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"; held.moved = true;
    if (kind === "left" || kind === "right") held.x += Math.sign(dx); else held.y += Math.sign(dy);
    play({ plate: held.plate, kind });
  }
  function up(event: React.PointerEvent) {
    const held = drag.current; drag.current = null; if (!held || held.moved) return;
    const { x, y } = point(event), index = Math.floor(y) * puzzle.size + Math.floor(x), under = puzzle.plates.flatMap((cells, at) => (platePositions(cells, placements[at], puzzle.size)?.includes(index) ? [at] : []));
    if (under.length > 1 && under.includes(plate) && held.plate === plate) setPlate(under[(under.indexOf(plate) + 1) % under.length]);
  }
  useEffect(() => { const cancel = () => { drag.current = null; }; window.addEventListener("pointercancel", cancel); return () => window.removeEventListener("pointercancel", cancel); }, []);
  async function askHint() { const found = await hint?.(latest.current), next = found?.move as OverprintMove | undefined; if (next) { setPlate(next.plate); setSaid(`Try the ${plateNames[next.plate].toLowerCase()} plate: ${next.kind === "turn" ? "turn it right" : next.kind === "back" ? "turn it left" : `move it ${next.kind}`}. ${found!.left} ${found!.left === 1 ? "move" : "moves"} to go from here.`); } }

  const layer = (index: number) => { const at = placements[index], path = platePath(turned(puzzle.plates[index], at.turn), UNIT); return <g key={index} style={{ mixBlendMode: "multiply", transform: `translate(${EDGE + at.column * UNIT}px, ${EDGE + at.row * UNIT}px)` }} className="op-plate"><path d={path} fill={inks[index]} fillOpacity={0.82} /><path d={path} fill={`url(#op${index})`} /></g>; };
  const chosenAt = placements[plate];
  return (
    <div className="op" onKeyDown={keys}>
      <div className="op__sheet">
        {lifted && !noStage ? <OverprintStage inks={inks} puzzle={puzzle} placements={placements} plate={plate} onUnavailable={() => { setNoStage(true); setLifted(false); setSaid("This device can’t show the lifted view. The flat sheet has everything."); }} /> : null}
        <svg ref={board} className={lifted && !noStage ? "is-away" : undefined} viewBox={`0 0 ${side} ${side}`} tabIndex={0} role="application" aria-label="Print sheet. Press 1, 2 or 3 to choose a plate, arrow keys to slide it, R to turn it, U to undo." aria-describedby="op-state" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
          <defs dangerouslySetInnerHTML={{ __html: inks.map((ink, index) => textureDef(`op${index}`, index, ink, UNIT)).join("") }} />
          <rect width={side} height={side} fill="#F7F9F6" />
          <g dangerouslySetInnerHTML={{ __html: [[EDGE / 2, EDGE / 2], [side - EDGE / 2, EDGE / 2], [EDGE / 2, side - EDGE / 2], [side - EDGE / 2, side - EDGE / 2]].map(([x, y]) => registrationMark(x, y, 22, colors.ink)).join("") }} />
          <g stroke="#C9D0CC" strokeWidth={1.5}>{Array.from({ length: puzzle.size + 1 }, (_, index) => <path key={index} d={`M${EDGE} ${EDGE + index * UNIT}H${side - EDGE}M${EDGE + index * UNIT} ${EDGE}V${side - EDGE}`} />)}</g>
          {puzzle.plates.map((_, index) => layer(index))}
          <path d={platePath(turned(puzzle.plates[plate], chosenAt.turn), UNIT)} style={{ transform: `translate(${EDGE + chosenAt.column * UNIT}px, ${EDGE + chosenAt.row * UNIT}px)` }} className="op-plate op-chosen" fill="none" stroke={colors.ink} strokeWidth={4} strokeDasharray={locked ? "0 99" : "9 6"} />
          {layers.map((count, index) => { const x = EDGE + (index % puzzle.size) * UNIT + UNIT / 2, y = EDGE + Math.floor(index / puzzle.size) * UNIT + UNIT / 2;
            if (marks.has(index)) return <g key={index}>{count === 2 ? <><circle cx={x} cy={y} r={15} fill="#fff" /><path d={`M${x - 7} ${y}L${x - 2} ${y + 6}L${x + 8} ${y - 6}`} fill="none" stroke={colors.ink} strokeWidth={4} /></> : <><circle cx={x} cy={y} r={15} fill="#fff" stroke={colors.ink} strokeWidth={4} /><text x={x} y={y + 6} textAnchor="middle" fontSize={18} fontWeight={700} fill={colors.ink}>{count === 3 ? "−1" : 2 - count}</text></>}</g>;
            return count > 1 ? <path key={index} d={`M${x - 10} ${y - 10}L${x + 10} ${y + 10}M${x + 10} ${y - 10}L${x - 10} ${y + 10}`} stroke="#fff" strokeWidth={5} /> : null; })}
        </svg>
      </div>
      <div className="op__side">
        <p id="op-state" className="op__state"><strong>{moves.length}</strong> {moves.length === 1 ? "move" : "moves"} <span>Fewest possible: {puzzle.par}</span></p>
        <p className="op__marks">{met} of {puzzle.marks.length} marks done{spare ? `, ${spare} ${spare === 1 ? "square" : "squares"} overprinted by mistake` : ""}.{moves.length ? "" : " A number shows how many more inks that square needs."}</p>
        <fieldset className="op__plates"><legend className="sr-only">Plate</legend>{puzzle.plates.map((cells, index) => <button key={index} type="button" aria-pressed={plate === index} onClick={() => setPlate(index)}><svg viewBox="-6 -6 252 252" aria-hidden="true"><path d={platePath(turned(cells, placements[index].turn), UNIT)} fill={inks[index]} fillOpacity={0.82} /><path d={platePath(turned(cells, placements[index].turn), UNIT)} fill={`url(#op${index})`} /></svg><span>{plateNames[index]}<small>{plateTextures[index]}</small></span></button>)}</fieldset>
        <div className="op__pad" role="group" aria-label={`Move the ${plateNames[plate].toLowerCase()} plate`}>
          {([["back", "Turn left"], ["up", "Up"], ["turn", "Turn right"], ["left", "Left"], ["down", "Down"], ["right", "Right"]] as const).map(([kind, label]) => <button key={kind} type="button" disabled={locked} aria-label={label} title={label} onClick={() => play({ plate, kind })}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4}><path d={{ up: "M12 20V5M5 11L12 4L19 11", down: "M12 4V19M5 13L12 20L19 13", left: "M20 12H5M11 5L4 12L11 19", right: "M4 12H19M13 5L20 12L13 19", turn: "M5 17A8 8 0 1 1 19 14M19 14L21.5 9.5M19 14L14.5 11.5", back: "M19 17A8 8 0 1 0 5 14M5 14L2.5 9.5M5 14L9.5 11.5" }[kind]} /></svg></button>)}
        </div>
        <div className="game-actions"><button type="button" disabled={locked || !moves.length} onClick={undo}>Undo</button><button type="button" disabled={locked || !moves.length} onClick={reset}>Start over</button><button type="button" aria-pressed={lifted} disabled={noStage} onClick={() => setLifted((value) => !value)}>{lifted ? "Lay flat" : "Lift plates"}</button>{hint ? <button type="button" disabled={locked} onClick={() => void askHint()}>Hint</button> : null}{solution ? <button type="button" aria-pressed={showing} onClick={() => setShowing((value) => !value)}>{showing ? "Show my sheet" : "Show one answer"}</button> : null}</div>
        <p className="game-said" role="status">{said}</p>
      </div>
    </div>
  );
}
