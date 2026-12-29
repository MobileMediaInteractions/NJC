import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameArt } from "@/components/games/art-image";
import { LinkInspector } from "@/components/studio/link-inspector";
import { CalendarPanel } from "@/components/studio-games/calendar-panel";
import { CatalogPanel, PlayersPanel, RemoveResult, SettingsPanel } from "@/components/studio-games/economy-panels";
import { CreatePanel, EditionPanel } from "@/components/studio-games/edition-panel";
import { isStudioSection, studioSections, type StudioSection } from "@/components/studio-games/sections";
import { SpatialHome, type Tile } from "@/components/studio-games/spatial-home";
import { achievements, badge, cover, symbol, wordmark, type AchievementId } from "@/games/art/art";
import { editionDay, longDay } from "@/games/calendar";
import { difficultyNames, gameIds, games, type GameDifficulty, type GameId } from "@/games/registry";
import { CARD_VERSION } from "@/lib/games/cards";
import { getGameSettings } from "@/lib/games/settings";
import { calendar, canRunEconomy, catalogForStudio, earnedBadges, editionForStudio, gamesViewer, recentChanges, report, specialsList } from "@/lib/games/studio";
import { shareTargets } from "@/lib/share/targets";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ section?: string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const [id] = (await params).section ?? []; const found = studioSections.find((section) => section.id === id); return found ? { title: found.name } : {}; }
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "No plays yet");

export default async function GamesStudioPage({ params }: Props) {
  const [id, item, ...extra] = (await params).section ?? [], viewer = await gamesViewer(); if (!viewer) return null;
  if (!id) return <Home />;
  if (!isStudioSection(id) || extra.length) notFound();
  if (item) { if (id !== "calendar" && id !== "create") notFound(); return <Edition id={item} />; }
  const admin = canRunEconomy(viewer.role);
  switch (id as StudioSection) {
    case "today": return <Today />;
    case "calendar": return <CalendarPanel {...await calendar()} />;
    case "create": return <CreatePanel specials={(await specialsList()).map((row) => ({ ...row, game: row.game as GameId }))} />;
    case "games": case "settings": case "economy": { const { settings, revision } = await getGameSettings(), section = studioSections.find((value) => value.id === id)!; return <div><h1>{section.name}</h1><p className="gs-lead">{section.about}.</p><SettingsPanel key={revision} settings={settings} revision={revision} canEdit={admin} view={id as "games"} />{id === "settings" ? <Changes /> : null}</div>; }
    case "players": return admin ? <PlayersPanel /> : <div><h1>Players</h1><p className="gs-lead">Only an administrator can look up players, because it shows an account’s balance and purchases.</p></div>;
    case "rewards": return <CatalogPanel canEdit={admin} items={(await catalogForStudio()).map(({ item: row, bought }) => ({ id: row.id, name: row.name, description: row.description, kind: row.kind, costPicas: row.costPicas, grant: row.grant, active: row.active, perPerson: row.perPerson, stock: row.stock, bought: Number(bought) }))} />;
    case "achievements": { const held = await earnedBadges(); return <div><h1>Achievements</h1><p className="gs-lead">Players earn these on the server when a daily puzzle is finished. How much each one pays is set in <Link href="/studio/games/economy">Economy</Link>.</p><ul className="gs-badges">{(Object.keys(achievements) as AchievementId[]).map((key) => <li key={key}><GameArt svg={badge(key)} /><strong>{achievements[key].name}</strong><span>{achievements[key].how}</span><span>Held by {held.get(key) ?? 0}</span></li>)}</ul></div>; }
    case "analytics": return <Analytics />;
    case "challenges": return <Challenges />;
    case "art": return <Art />;
  }
}
async function Home() {
  const [{ today, cells, ready, target }, { settings }] = await Promise.all([calendar(1, 45), getGameSettings()]), now = cells.filter((cell) => cell.date === today), bad = cells.filter((cell) => cell.health.length), to = (id: StudioSection) => `/studio/games/${id}`;
  const tiles: Record<StudioSection, Tile[]> = {
    today: gameIds.map((game) => { const cell = now.find((value) => value.game === game); return { href: cell ? `/studio/games/calendar/${cell.id}` : to("calendar"), title: cell ? `${games[game].name} #${cell.number}` : games[game].name, note: !cell ? "Not made yet" : cell.status === "withdrawn" ? "Withdrawn" : `${difficultyNames[cell.difficulty]}, ${cell.starts} started`, art: cover(game, 600, 420, `t${game}`), warn: !cell || cell.health.length > 0 }; }),
    games: gameIds.map((game) => ({ href: to("games"), title: games[game].name, note: settings.games[game].visible ? "Open to players" : "Closed", art: symbol(game) })),
    create: [{ href: to("create"), title: "New special", note: "Alibi, Misprint or Overprint" }],
    calendar: [{ href: to("calendar"), title: `Ready for ${ready} ${ready === 1 ? "day" : "days"}`, note: bad.length ? `${bad.length} need attention` : `Target ${target}, every puzzle checked`, warn: ready < 3 || bad.length > 0 }, ...cells.filter((cell) => cell.date > today).slice(0, 6).map((cell) => ({ href: `/studio/games/calendar/${cell.id}`, title: `${games[cell.game].name} #${cell.number}`, note: `${longDay(cell.date)}, ${difficultyNames[cell.difficulty].toLowerCase()}`, art: symbol(cell.game), warn: cell.health.length > 0 }))],
    players: [{ href: to("players"), title: "Find a player", note: "Balances, purchases and refunds" }],
    challenges: [{ href: to("challenges"), title: "Invitations", note: "Opened, started and finished" }],
    achievements: (["full-edition", "perfect-overprint", "week-alibi", "first-misprint"] as const).map((key) => ({ href: to("achievements"), title: achievements[key].name, note: achievements[key].how, art: badge(key) })),
    rewards: [{ href: to("rewards"), title: "The shop", note: settings.rewards.active ? "Open" : "Closed" }],
    economy: [{ href: to("economy"), title: "Earning rules", note: `Up to ${settings.rewards.dailyPicas} Picas a day` }, { href: to("economy"), title: "NJC+ conversion", note: settings.rewards.conversion.active ? "On" : "Off until a rate is approved" }],
    analytics: [{ href: to("analytics"), title: "Last 14 days", note: "Starts, finishes, returns" }],
    art: gameIds.map((game) => ({ href: to("art"), title: `${games[game].name} pictures`, note: "Wide, square and tall", art: cover(game, 600, 420, `a${game}`) })),
    settings: [{ href: to("settings"), title: settings.open ? "Games are open" : "Games are closed", note: settings.onHomepage ? "Shown on the homepage" : "Not on the homepage", warn: !settings.open }],
  };
  return <><h1 className="sr-only">Games Studio</h1><SpatialHome tiles={tiles} /></>;
}
async function Today() {
  const { today, cells, ready, target } = await calendar(0, 30), now = cells.filter((cell) => cell.date === today);
  return <div><h1>{longDay(today)}</h1><p className="gs-lead">New puzzles open at midnight in New Jersey, by date. No overnight job has to run for that. The calendar is ready for {ready} of {target} days.</p>{now.length ? <ul className="gs-today">{now.map((cell) => <li key={cell.id}><Link href={`/studio/games/calendar/${cell.id}`}><GameArt svg={cover(cell.game, 600, 420, `n${cell.game}`)} /><strong>{games[cell.game].name} #{cell.number}</strong><span>{difficultyNames[cell.difficulty]}. {cell.starts} started. {cell.status === "withdrawn" ? "Withdrawn." : cell.health.length ? cell.health[0] : "Checked."}</span></Link></li>)}</ul> : <p>Today’s puzzles haven’t been opened by anyone yet. They’re made when the first player arrives, or when you <Link href="/studio/games/calendar">fill the calendar</Link>.</p>}</div>;
}
async function Edition({ id }: { id: string }) {
  const found = await editionForStudio(id); if (!found) notFound(); const { row, open, plays, revisions } = found;
  return <EditionPanel key={row.revision} today={editionDay()} open={open} plays={plays} draft={{ definition: row.definition, answer: row.answer }} edition={{ id: row.id, game: row.game as GameId, number: row.number, slug: row.slug, title: row.title, date: row.editionDate, difficulty: row.difficulty as GameDifficulty, status: row.status, revision: row.revision, note: row.note, withdrawnReason: row.withdrawnReason }} revisions={revisions.map((item) => ({ revision: item.revision, reason: item.reason, at: item.createdAt.toISOString(), definition: item.definition, answer: item.answer }))} />;
}
async function Changes() {
  const rows = await recentChanges(); return <section><h2>Recent changes</h2>{rows.length ? <ul className="gs-versions">{rows.map((row) => <li key={row.id}><strong>{row.action.replace("games.", "").replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase())}</strong> <span>{row.actor ?? "Staff"}, {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(row.at)}</span></li>)}</ul> : <p>Nothing has been changed yet.</p>}</section>;
}
async function Analytics() {
  const data = await report(), sum = (game: GameId, key: "starts" | "solved" | "missed" | "hinted") => data.daily.filter((row) => row.game === game).reduce((total, row) => total + row[key], 0), most = Math.max(1, ...data.returns.map((row) => row.players));
  return <div><h1>Analytics</h1><p className="gs-lead">{longDay(data.from)} to {longDay(data.today)}, for puzzles dated in that time.</p>
    <div className="gs-scroll"><table className="gs-table"><thead><tr><th scope="col">Game</th><th scope="col">Started</th><th scope="col">Solved</th><th scope="col">Gave up or missed</th><th scope="col">Solved with hints</th></tr></thead><tbody>{gameIds.map((game) => <tr key={game}><th scope="row">{games[game].name}</th><td>{sum(game, "starts")}</td><td>{sum(game, "solved")} ({percent(sum(game, "solved"), sum(game, "starts"))})</td><td>{sum(game, "missed")}</td><td>{sum(game, "hinted")}</td></tr>)}</tbody></table></div>
    <h2>Came back the next day</h2>{data.returns.length ? <ul className="gs-bars">{data.returns.map((row) => <li key={row.day}><span>{longDay(row.day)}</span><span className="gs-bar" aria-hidden="true"><i style={{ width: `${(row.players / most) * 100}%` }}><b style={{ width: `${row.players ? (row.back / row.players) * 100 : 0}%` }} /></i></span><span>{row.day >= data.today ? `${row.players} played` : `${row.back} of ${row.players}`}</span></li>)}</ul> : <p>Nobody has played yet.</p>}
    <p className="gs-note">A player is one account, or one browser for people who aren’t signed in, so someone using two browsers counts twice. Today can’t have next-day returns yet.</p>
    <h2>By day</h2>{data.daily.length ? <div className="gs-scroll"><table className="gs-table"><thead><tr><th scope="col">Day</th><th scope="col">Game</th><th scope="col">Started</th><th scope="col">Solved</th><th scope="col">Middle result over par</th></tr></thead><tbody>{data.daily.map((row) => <tr key={`${row.game}${row.date}`}><th scope="row">{longDay(row.date!)}</th><td>{games[row.game as GameId].name}</td><td>{row.starts}</td><td>{row.solved}</td><td>{row.over ?? "Doesn’t apply"}</td></tr>)}</tbody></table></div> : <p>Results appear here once people play.</p>}
    <h2>Picas</h2><p>{data.picas.earned} earned and {data.picas.spent} spent, across {data.picas.holders} {data.picas.holders === 1 ? "account" : "accounts"}, all time.</p></div>;
}
async function Challenges() {
  const data = await report(), total = (event: string, game?: string) => data.counts.filter((row) => row.event === event && (!game || row.game === game)).reduce((sum, row) => sum + row.total, 0);
  return <div><h1>Challenges</h1><p className="gs-lead">What happened after someone chose Challenge a friend, in the last 14 days. Counted only for people who allow measurement, so real numbers are higher.</p>
    <div className="gs-scroll"><table className="gs-table"><thead><tr><th scope="col">Game</th><th scope="col">Sharing opened</th><th scope="col">Handed to an app</th><th scope="col">Copied</th><th scope="col">Invitation opened</th><th scope="col">Friend started</th><th scope="col">Friend finished</th></tr></thead><tbody>{gameIds.map((game) => <tr key={game}><th scope="row">{games[game].name}</th>{["share_open", "share_handoff", "share_copy", "challenge_open", "challenge_start", "challenge_finish"].map((event) => <td key={event}>{total(event, game)}</td>)}</tr>)}</tbody></table></div><p className="gs-note">We can see that someone opened an app or copied a link. We can’t see whether they posted, so nothing here says they did.</p>
    <h2>Result pages</h2><p>{data.resultPages} live now. Players make these themselves and can remove them. Remove one here if it’s being misused.</p><RemoveResult /></div>;
}
async function Art() {
  const { cells, today } = await calendar(0, 0), shapes = [["wide", "Wide, 1200 by 630"], ["square", "Square, 1080 by 1080"], ["story", "Tall, 1080 by 1920"]] as const;
  return <div><h1>Art & Sharing</h1><p className="gs-lead">Drawn by code from fixed shapes. A picture never contains anything from inside a puzzle.</p>
    {gameIds.map((game) => { const cell = cells.find((value) => value.game === game && value.date === today), path = (shape: string) => `/social/games/${CARD_VERSION}/${shape}/${cell ? `${game}/${cell.number}` : "hub"}`; return <section key={game} className="gs-art"><div className="gs-art__name"><GameArt svg={wordmark(game, "dark")} label={games[game].name} /></div><ul>{shapes.map(([shape, name]) => <li key={shape} className={`is-${shape}`}>
      {/* The exact files that apps fetch. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={path(shape)} alt={`${name} picture for ${games[game].name}`} loading="lazy" /><a href={path(shape)} download={`courier-${game}-${shape}.png`}>{name}</a></li>)}<li className="is-small"><GameArt svg={symbol(game)} /><span>Symbol</span></li></ul></section>; })}
    <h2>Check a link</h2><LinkInspector start="/games" canRefresh suggestions={[{ name: "Courier Games", path: "/games" }, ...gameIds.map((game) => ({ name: games[game].name, path: `/games/${game}` }))]} />
    <h2>What each app accepts</h2><div className="gs-scroll"><table className="gs-table"><thead><tr><th scope="col">App</th><th scope="col">Our link carries</th><th scope="col">Picture</th></tr></thead><tbody>{shareTargets.map((target) => <tr key={target.id}><th scope="row">{target.name}</th><td>{target.carries === "link only" ? "The link only" : "Text and link"}</td><td>{target.id === "email" ? "Attach it by hand" : "From the link’s preview"}</td></tr>)}<tr><th scope="row">Discord, Messages, Instagram</th><td>Through the phone’s own share menu, or by copying</td><td>Attached, where the phone allows it</td></tr></tbody></table></div>
    <h2>Post from the Courier</h2><p>Staff posts go through the newsroom’s own accounts, one at a time and by hand. Add a puzzle to <Link href="/studio/links">Link in Bio</Link>, or send a <Link href="/studio/notifications">site notification</Link>. Nothing here posts by itself.</p></div>;
}
