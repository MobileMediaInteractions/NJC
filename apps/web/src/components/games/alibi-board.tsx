"use client";

import { useState } from "react";
import { portrait } from "@/games/art/art";
import { rules, type AlibiCase, type Conflict, type Exhibit } from "@/games/alibi/engine";
import { exhibitNames, exhibitText, reasonText, statementText } from "@/games/alibi/words";
import { GameArt } from "@/components/games/art-image";
import type { Progress, Verdict } from "@/components/games/use-play";

type Notes = { opened: string[]; cleared: string[]; statement: string | null; proof: string[]; notes: string };
const list = (value: unknown, allowed: string[]) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && allowed.includes(item)) : []);
function notesFrom(game: AlibiCase, progress: Progress): Notes { const exhibits = game.exhibits.map((item) => item.id), statements = game.statements.map((item) => item.id); return { opened: list(progress.opened, exhibits), cleared: list(progress.cleared, statements), statement: list([progress.statement], statements)[0] ?? null, proof: list(progress.proof, exhibits), notes: typeof progress.notes === "string" ? progress.notes.slice(0, 1500) : "" }; }

export function TownMapView({ game }: { game: AlibiCase }) {
  const at = (id: string) => game.map.places.find((place) => place.id === id)!, xs = game.map.places.map((place) => place.x), ys = game.map.places.map((place) => place.y), pad = 62, side = 84, scale = 5.6;
  const minX = Math.min(...xs), minY = Math.min(...ys), width = (Math.max(...xs) - minX) * scale + side * 2, height = (Math.max(...ys) - minY) * scale + pad * 2, x = (value: number) => (value - minX) * scale + side, y = (value: number) => (value - minY) * scale + pad;
  return (
    <figure className="al-map">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Tram map. The same times are in the list below.">
        {game.map.links.map((link) => { const a = at(link.a), b = at(link.b); return <path key={`${link.a}${link.b}`} d={`M${x(a.x)} ${y(a.y)}L${x(b.x)} ${y(b.y)}`} className="al-map__line" />; })}
        {game.map.links.map((link) => { const a = at(link.a), b = at(link.b), cx = (x(a.x) + x(b.x)) / 2, cy = (y(a.y) + y(b.y)) / 2; return <g key={`${link.a}${link.b}t`}><rect x={cx - 25} y={cy - 14} width={50} height={28} rx={14} className="al-map__time" /><text x={cx} y={cy + 6} textAnchor="middle" className="al-map__minutes">{link.minutes} m</text></g>; })}
        {game.map.places.map((place) => <g key={place.id}><circle cx={x(place.x)} cy={y(place.y)} r={11} className="al-map__stop" /><text x={x(place.x)} y={y(place.y) - 21} textAnchor="middle" className="al-map__name">{place.name}</text></g>)}
      </svg>
      <details><summary>Travel times as a list</summary><ul>{game.map.links.map((link) => <li key={`${link.a}${link.b}`}>{at(link.a).name} to {at(link.b).name}: {link.minutes} minutes</li>)}</ul></details>
    </figure>
  );
}
function ExhibitDrawing({ kind }: { kind: Exhibit["kind"] }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 3 } as const;
  return <svg viewBox="0 0 64 44" aria-hidden="true" className="al-doc__art">{kind === "ticket" ? <><path {...line} d="M3 7H61V17A5 5 0 0 0 61 27V37H3V27A5 5 0 0 0 3 17Z" /><circle cx={49} cy={22} r={4} fill="currentColor" /><path {...line} strokeDasharray="3 3" d="M39 7V37" /></> : kind === "receipt" ? <><path {...line} d="M17 2H47V41L42 37L37 41L32 37L27 41L22 37L17 41Z" /><path {...line} d="M23 11H41M23 18H41M23 25H34" /></> : kind === "register" ? <><path {...line} d="M6 5H58V39H6ZM6 15H58M24 15V39" /><circle cx={15} cy={27} r={4} fill="currentColor" /></> : kind === "log" ? <><path {...line} d="M18 41V4H46V41M10 41H54" /><circle cx={39} cy={24} r={3.5} fill="currentColor" /></> : kind === "notice" ? <><path {...line} d="M8 10H56V40H8ZM22 10L32 2L42 10" /><path {...line} d="M18 21H46M18 30H38" /></> : <><path {...line} d="M10 15L32 5L54 15V33L32 42L10 33ZM10 15L32 24L54 15M32 24V42" /></>}</svg>;
}
export function AlibiBoard({ game, initial, locked, attempts, tries, answer, busy, onChange, onClose, hint }: { game: AlibiCase; initial: Progress; locked: boolean; attempts: number; tries: number; answer?: { statement: string; ending: string; reasons: Conflict[] }; busy: boolean; onChange: (progress: Progress) => void; onClose: (body: { statement: string; exhibits: string[]; examined: string[] }) => Promise<Verdict | null>; hint?: () => Promise<Record<string, unknown> | null> }) {
  const [state, setState] = useState(() => notesFrom(game, initial)), [said, setSaid] = useState("");
  const change = (next: Partial<Notes>) => { const value = { ...state, ...next }; setState(value); onChange(value); };
  const toggle = (items: string[], id: string) => (items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  const number = (id: string) => game.exhibits.findIndex((item) => item.id === id) + 1, who = (id: string) => game.people.find((item) => item.id === id)!, chosen = game.statements.find((item) => item.id === state.statement);
  async function close() {
    if (!state.statement || !state.proof.length) { setSaid(!state.statement ? "Choose the statement that can’t be true." : "Choose at least one exhibit as proof."); return; }
    const verdict = await onClose({ statement: state.statement, exhibits: state.proof, examined: state.opened });
    if (!verdict || (verdict.statement && verdict.evidence)) { setSaid(""); return; }
    setSaid(`${verdict.statement ? "That’s the right statement, but those exhibits don’t rule it out." : "That statement could still be true."} ${verdict.left} ${verdict.left === 1 ? "try" : "tries"} left.`);
  }
  async function askHint() {
    const found = await hint?.(); if (!found) return;
    if (Array.isArray(found.cleared)) { change({ cleared: [...new Set([...state.cleared, ...(found.cleared as string[])])] }); setSaid(`${(found.cleared as string[]).map((id) => who(game.statements.find((item) => item.id === id)!.person).name).join(" and ")} could be telling the truth. Marked for you.`); }
    else if (typeof found.exhibit === "string") { change({ opened: [...new Set([...state.opened, found.exhibit])] }); setSaid(`Exhibit ${number(found.exhibit)} is part of the proof.`); }
  }
  const truth = answer && game.statements.find((item) => item.id === answer.statement);
  return (
    <div className="al">
      <div className="al__story"><h2>{game.title}</h2><p>{game.intro}</p></div>
      <div className="al__map"><TownMapView game={game} /><details className="al__rules" open={!locked && !state.opened.length}><summary>What always holds</summary><ul>{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul></details></div>
      <section className="al__statements" aria-labelledby="al-statements"><h3 id="al-statements">Statements</h3><ul>{game.statements.map((statement) => { const speaker = who(statement.person), picked = state.statement === statement.id, cleared = state.cleared.includes(statement.id); return <li key={statement.id} className={`${picked ? "is-picked" : ""}${cleared ? " is-cleared" : ""}${truth?.id === statement.id ? " is-false" : ""}`}><GameArt svg={portrait(speaker.name)} className="al__face" /><div><p className="al__who"><strong>{speaker.name}</strong>, {speaker.role}</p><blockquote>{statementText(game, statement)}</blockquote>{truth?.id === statement.id ? <p className="al__false">Can’t be true</p> : null}<div className="game-actions"><button type="button" disabled={locked} aria-pressed={picked} onClick={() => change({ statement: picked ? null : statement.id, cleared: state.cleared.filter((item) => item !== statement.id) })}>Can’t be true</button><button type="button" disabled={locked} aria-pressed={cleared} onClick={() => change({ cleared: toggle(state.cleared, statement.id), statement: picked ? null : state.statement })}>Could be true</button></div></div></li>; })}</ul></section>
      <section className="al__exhibits" aria-labelledby="al-exhibits"><h3 id="al-exhibits">Exhibits</h3><ol>{game.exhibits.map((exhibit, index) => { const open = state.opened.includes(exhibit.id), used = state.proof.includes(exhibit.id); return <li key={exhibit.id} className={`al-doc${open ? " is-open" : ""}${used ? " is-used" : ""}`}><ExhibitDrawing kind={exhibit.kind} /><p className="al-doc__name">{index + 1}. {exhibitNames[exhibit.kind]}</p>{open ? <><p className="al-doc__text">{exhibitText(game, exhibit)}</p><button type="button" disabled={locked} aria-pressed={used} onClick={() => change({ proof: toggle(state.proof, exhibit.id) })}>{used ? "Used as proof" : "Use as proof"}</button></> : <button type="button" onClick={() => change({ opened: [...state.opened, exhibit.id] })} aria-label={`Examine exhibit ${index + 1}, ${exhibitNames[exhibit.kind]}`}>Examine</button>}</li>; })}</ol></section>
      {locked ? answer && truth ? <section className="al__after" aria-labelledby="al-after"><h3 id="al-after">What happened</h3><p>{answer.ending}</p><h4>Why {who(truth.person).name}’s statement fails</h4><ul>{answer.reasons.map((reason) => <li key={reason.exhibits.join()}>{reasonText(game, truth, reason)}</li>)}</ul></section> : null : (
        <section className="al__close" aria-labelledby="al-close"><h3 id="al-close">Close the case</h3><p>{chosen ? `${who(chosen.person).name}’s statement can’t be true` : "Choose a statement"}{state.proof.length ? `, because of exhibit ${[...state.proof].map(number).sort((a, b) => a - b).join(" and ")}.` : chosen ? ". Now choose the exhibits that prove it." : ", then the exhibits that rule it out."}</p><div className="game-actions"><button type="button" className="is-main" disabled={busy} onClick={() => void close()}>Close the case</button>{hint ? <button type="button" disabled={busy} onClick={() => void askHint()}>Hint</button> : null}<span>{tries - attempts} {tries - attempts === 1 ? "try" : "tries"} left</span></div><p className="game-said" role="status">{said}</p><label className="al__notes">Your notes<textarea rows={3} maxLength={1500} value={state.notes} onChange={(event) => change({ notes: event.target.value })} /></label></section>
      )}
    </div>
  );
}
