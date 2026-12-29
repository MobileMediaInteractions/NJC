"use client";

import { PublicLink } from "@/components/studio/public-link";
import Link from "next/link";
import { useMemo, useState } from "react";
import { longDay } from "@/games/calendar";
import { difficulties, difficultyNames, editionPath, games, type GameDifficulty, type GameId } from "@/games/registry";
import { Notice } from "@/components/studio-games/notice";
import { complete, freshDraft, Playtest, problems, PuzzleEditor, type Draft } from "@/components/studio-games/puzzle-editor";
import { useStudio } from "@/components/studio-games/use-studio";

type Edition = { id: string; game: GameId; number: number | null; slug: string | null; title: string | null; date: string | null; difficulty: GameDifficulty; status: string; revision: number; note: string | null; withdrawnReason: string | null };
type Revision = Draft & { revision: number; reason: string; at: string };

function Checks({ game, draft }: { game: GameId; draft: Draft }) { const wrong = useMemo(() => problems(game, draft.definition, draft.answer), [game, draft]); return <div className={`gs-notice ${wrong.length ? "is-bad" : "is-good"}`}>{wrong.length ? <><p>Not ready to save:</p><ul>{wrong.map((item) => <li key={item}>{item}</li>)}</ul></> : <p>Checked. This puzzle can be solved and has a fair answer.</p>}</div>; }
function Tabs({ value, onChange, names }: { value: string; onChange: (value: string) => void; names: Array<[string, string]> }) { return <div className="gs-tabs" role="tablist">{names.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}>{name}</button>)}</div>; }

export function EditionPanel({ edition, draft: original, open, plays, revisions, today }: { edition: Edition; draft: Draft; open: boolean; plays: number; revisions: Revision[]; today: string }) {
  const { busy, said, send } = useStudio(), [draft, setDraft] = useState(original), [tab, setTab] = useState("play"), [level, setLevel] = useState(edition.difficulty), [why, setWhy] = useState(""), [title, setTitle] = useState(edition.title ?? ""), [day, setDay] = useState(edition.date ?? ""), [round, setRound] = useState(0);
  const changed = JSON.stringify(draft) !== JSON.stringify(original) || level !== edition.difficulty || title !== (edition.title ?? ""), { game } = edition, withdrawn = edition.status === "withdrawn", daily = Boolean(edition.date);
  const save = () => send({ action: "save", id: edition.id, revision: edition.revision, difficulty: level, definition: draft.definition, answer: draft.answer, reason: why, title: title || undefined }, open ? "Corrected. Anyone already playing finishes the version they started." : "Saved.");
  return (
    <div><p><Link href={daily ? "/studio/games/calendar" : "/studio/games/create"}>{daily ? "Back to the calendar" : "Back to Create"}</Link></p>
      <h1>{games[game].name} {edition.number ? `#${edition.number}` : edition.title}</h1>
      <p className="gs-lead">{edition.date ? longDay(edition.date) : "Special"}. {withdrawn ? `Withdrawn: ${edition.withdrawnReason}` : open ? `Open to players, ${plays} started.` : edition.status === "draft" ? "Draft, not visible to players." : "Not open yet."} Version {edition.revision}.</p>
      <div className="gs-choices">
        {!open && daily && !withdrawn ? <><label>Difficulty<select value={level} onChange={(event) => setLevel(event.target.value as GameDifficulty)}>{difficulties.map((value) => <option key={value} value={value}>{difficultyNames[value]}</option>)}</select></label><button type="button" disabled={busy} onClick={async () => { if (await send({ action: "regenerate", id: edition.id, revision: edition.revision, difficulty: level }, "A new puzzle has replaced this one.")) window.location.reload(); }}>Generate another</button>
          <label>Trade days with<input type="date" min={today} value={day} onChange={(event) => setDay(event.target.value)} /></label><button type="button" disabled={busy || day === edition.date || day <= today} onClick={async () => { if (await send({ action: "schedule", id: edition.id, day }, "The two puzzles traded days.")) window.location.reload(); }}>Trade</button></> : null}
        {edition.status === "draft" ? <button type="button" className="is-main" disabled={busy || changed} onClick={() => void send({ action: "publish-special", id: edition.id }, "Published. Anyone can play it now.")}>Publish</button> : null}
        {open ? <PublicLink className="gs-button" href={editionPath(game, edition.slug ?? edition.number!)} target="_blank" rel="noopener">See it live</PublicLink> : null}
        {withdrawn ? <button type="button" disabled={busy} onClick={() => void send({ action: "restore", id: edition.id }, "Restored.")}>Restore</button> : null}
      </div><Notice said={said} />
      <Tabs value={tab} onChange={setTab} names={[["play", "Playtest"], ["edit", "Edit"], ["versions", `Versions (${revisions.length + 1})`], ...(withdrawn ? [] : [["withdraw", "Withdraw"] as [string, string]])]} />
      {tab === "play" ? <Playtest key={round} game={game} draft={draft} /> : tab === "edit" ? <><PuzzleEditor game={game} draft={draft} onChange={setDraft} /><Checks game={game} draft={draft} /><div className="gs-save">{edition.slug ? <label>Title<input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} /></label> : null}<label>{open ? "What was wrong" : "What you changed"}<input value={why} maxLength={300} onChange={(event) => setWhy(event.target.value)} /></label><button type="button" className="is-main" disabled={busy || !changed || why.trim().length < 4 || problems(game, draft.definition, draft.answer).length > 0} onClick={() => void save()}>{open ? "Correct this puzzle" : "Save"}</button><button type="button" disabled={!changed} onClick={() => { setDraft(original); setLevel(edition.difficulty); setTitle(edition.title ?? ""); setRound((value) => value + 1); }}>Discard changes</button></div>{open ? <p className="gs-note">Players can already open this. Finished results stay as they are.</p> : null}</>
        : tab === "versions" ? <ul className="gs-versions"><li><strong>Version {edition.revision}</strong> <span>In use. {edition.note}</span></li>{revisions.map((item) => <li key={item.revision}><strong>Version {item.revision}</strong> <span>Replaced {new Date(item.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}: {item.reason}</span><button type="button" onClick={() => { setDraft(complete(game, { definition: item.definition, answer: item.answer })); setWhy(`Back to version ${item.revision}`); setRound((value) => value + 1); setTab("edit"); }}>Bring back</button></li>)}</ul>
        : <div className="gs-save"><p>Withdraw a puzzle only when it’s unfair or wrong. Finished results still count, and nobody loses a streak over it.</p><label>What’s wrong with it<input value={why} maxLength={300} onChange={(event) => setWhy(event.target.value)} /></label><button type="button" disabled={busy || why.trim().length < 4} onClick={() => void send({ action: "withdraw", id: edition.id, reason: why }, "Withdrawn. Players now see an explanation instead.")}>Withdraw this puzzle</button></div>}
    </div>
  );
}
export function CreatePanel({ specials }: { specials: Array<{ id: string; game: GameId; title: string | null; status: string }> }) {
  const { busy, said, setSaid, send } = useStudio(), [game, setGame] = useState<GameId>("alibi"), [level, setLevel] = useState<GameDifficulty>("steady"), [draft, setDraft] = useState<Draft | null>(null), [tab, setTab] = useState("edit"), [title, setTitle] = useState(""), [slug, setSlug] = useState(""), [round, setRound] = useState(0);
  const start = () => { setDraft(freshDraft(game, level)); setRound((value) => value + 1); setTab("edit"); setSaid(null); };
  return (
    <div><h1>Create</h1><p className="gs-lead">Start from a generated puzzle, then make it yours. Specials sit beside the daily games and have their own address.</p>
      <div className="gs-choices"><label>Game<select value={game} onChange={(event) => { setGame(event.target.value as GameId); setDraft(null); }}>{Object.values(games).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Difficulty<select value={level} onChange={(event) => setLevel(event.target.value as GameDifficulty)}>{difficulties.map((value) => <option key={value} value={value}>{difficultyNames[value]}</option>)}</select></label><button type="button" className="is-main" onClick={start}>{draft ? "Start over with another" : "Start a puzzle"}</button></div><Notice said={said} />
      {draft ? <><Tabs value={tab} onChange={setTab} names={[["edit", "Edit"], ["play", "Playtest"]]} />{tab === "edit" ? <PuzzleEditor key={round} game={game} draft={draft} onChange={setDraft} /> : <Playtest key={round} game={game} draft={draft} />}<Checks game={game} draft={draft} />
        <div className="gs-save"><label>Title<input value={title} maxLength={80} onChange={(event) => { setTitle(event.target.value); setSlug(event.target.value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^[-0-9]+|-+$/g, "")); }} /></label><label>Address: /games/{game}/<input value={slug} maxLength={80} spellCheck={false} onChange={(event) => setSlug(event.target.value)} /></label><button type="button" className="is-main" disabled={busy || title.trim().length < 3 || !slug || problems(game, draft.definition, draft.answer).length > 0} onClick={async () => { const made = await send({ action: "create-special", game, title, slug, difficulty: level, ...draft }, "Saved as a draft. Open it below to publish."); if (made) { setDraft(null); setTitle(""); setSlug(""); } }}>Save as draft</button></div></> : null}
      <h2>Specials</h2>{specials.length ? <ul className="gs-versions">{specials.map((item) => <li key={item.id}><Link href={`/studio/games/create/${item.id}`}><strong>{item.title}</strong></Link> <span>{games[item.game].name}, {item.status === "published" ? "open to players" : item.status}</span></li>)}</ul> : <p>No specials yet.</p>}
    </div>
  );
}
