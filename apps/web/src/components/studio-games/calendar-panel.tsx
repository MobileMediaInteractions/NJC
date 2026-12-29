"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, longDay } from "@/games/calendar";
import { difficultyNames, gameIds, games } from "@/games/registry";
import type { CalendarCell } from "@/lib/games/studio";
import { Notice } from "@/components/studio-games/notice";
import { useStudio } from "@/components/studio-games/use-studio";

export function CalendarPanel({ today, cells, ready, target }: { today: string; cells: CalendarCell[]; ready: number; target: number }) {
  const { busy, said, send } = useStudio(), [ahead, setAhead] = useState(14), at = new Map(cells.map((cell) => [`${cell.game}/${cell.date}`, cell])), bad = cells.filter((cell) => cell.health.length), days = Array.from({ length: ahead + 4 }, (_, index) => addDays(today, index - 3));
  return (
    <div><h1>Calendar</h1>
      <p className="gs-lead">{ready >= target ? `Ready for the next ${ready} days.` : `Ready for ${ready} ${ready === 1 ? "day" : "days"}. The target is ${target}.`} {bad.length ? `${bad.length} ${bad.length === 1 ? "puzzle has" : "puzzles have"} a problem.` : "Every puzzle has been checked and can be solved."}</p>
      <div className="gs-choices"><button type="button" className="is-main" disabled={busy} onClick={() => void send({ action: "replenish" }, "The calendar is full. Puzzles already there weren’t touched.")}>Fill empty days</button><button type="button" onClick={() => setAhead((value) => (value > 14 ? 14 : 60))}>{ahead > 14 ? "Show two weeks" : "Show two months"}</button></div><Notice said={said} />
      <div className="gs-scroll"><table className="gs-table gs-calendar"><thead><tr><th scope="col">Day</th>{gameIds.map((game) => <th scope="col" key={game}>{games[game].name}</th>)}</tr></thead><tbody>{days.map((day) => <tr key={day} className={day === today ? "is-today" : ""}><th scope="row">{day === today ? "Today" : longDay(day)}</th>{gameIds.map((game) => { const cell = at.get(`${game}/${day}`); return <td key={game}>{cell ? <Link href={`/studio/games/calendar/${cell.id}`} className={cell.health.length ? "is-bad" : cell.status === "withdrawn" ? "is-withdrawn" : ""}><strong>#{cell.number}</strong> {difficultyNames[cell.difficulty]}<small>{cell.health.length ? cell.health[0] : cell.status === "withdrawn" ? "Withdrawn" : cell.open ? `Open, ${cell.starts} started` : cell.origin === "edited" ? "Edited by hand" : "Ready"}</small></Link> : <span className="gs-empty">{day < today ? "None" : "Empty"}</span>}</td>; })}</tr>)}</tbody></table></div></div>
  );
}
