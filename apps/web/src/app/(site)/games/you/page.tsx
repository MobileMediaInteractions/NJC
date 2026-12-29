import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameArt } from "@/components/games/art-image";
import { WalletPanel } from "@/components/games/wallet-panel";
import { achievements, badge, finishedPrint, type AchievementId } from "@/games/art/art";
import { longDay } from "@/games/calendar";
import { inkSet, inkSets } from "@/games/inks";
import { editionPath, gameIds, games } from "@/games/registry";
import { outcome, perfect, sentence, type GameScore } from "@/games/score";
import { gameStreak, history, prints } from "@/lib/games/plays";
import { readPlayer } from "@/lib/games/request";
import { levelFor } from "@/lib/games/reward-rules";
import { getGameSettings } from "@/lib/games/settings";
import { wallet } from "@/lib/games/wallet";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your games", robots: { index: false, follow: false } };
const inksOf = (grant: unknown) => { const set = (grant as { set?: string } | undefined)?.set; return set ? inkSets[inkSet(set)].inks : undefined; };
const day = (date: Date) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }).format(date);

export default async function YourGamesPage() {
  const { settings } = await getGameSettings(); if (!settings.open) notFound();
  const player = await readPlayer(false), user = player.userClerkId;
  const [plays, all, made, money, streaks] = await Promise.all([history(player), gameStreak(null, player), prints(player), user && settings.rewards.active ? wallet(user) : null, Promise.all(gameIds.map((game) => gameStreak(game, player)))]);
  const done = plays.filter((play) => play.status !== "playing"), have = new Set(money?.achievements.map((item) => item.achievement)), level = money ? levelFor(money.xp, settings.rewards.levelBase) : null;
  const title = money?.owned.find((item) => item.receipt.kind === "title" && item.usedFor === "worn"), worn = money?.owned.find((item) => item.receipt.kind === "inks" && item.usedFor === "worn"), inks = inksOf(worn?.receipt.grant);
  return (
    <div className="games games-plain">
      <h1 className="is-words">Your games</h1>
      {title ? <p className="games-plain__lead">{String((title.receipt.grant as { title?: string }).title ?? "")}</p> : null}
      {!user ? <p className="games-plain__lead">These results live in this browser. <Link href="/sign-in?redirect_url=/games/you">Sign in</Link> to keep them on every device and start earning.</p> : null}
      {level && money ? <section className="you-level" aria-label="Level and Picas"><div><h2>Level {level.level}</h2><progress value={level.into} max={level.needed} aria-label="Progress to the next level" /><p>{level.needed - level.into} experience to level {level.level + 1}. Experience is never spent.</p></div><div><h2>{money.picas} {money.picas === 1 ? "Pica" : "Picas"}</h2><p>Earned by finishing daily puzzles. A pica is a printer’s measure, a sixth of an inch.</p></div></section> : null}
      <section><h2>Statistics</h2>{done.length ? <table className="you-stats"><thead><tr><th scope="col">Game</th><th scope="col">Finished</th><th scope="col">Perfect</th><th scope="col">Streak</th><th scope="col">Best</th></tr></thead><tbody>{gameIds.map((game, index) => { const mine = done.filter((play) => play.game === game), solved = mine.filter((play) => play.status === "solved"); return <tr key={game}><th scope="row">{games[game].name}</th><td>{solved.length} of {mine.length}</td><td>{solved.filter((play) => perfect(play.score as GameScore)).length}</td><td>{streaks[index].current}</td><td>{streaks[index].best}</td></tr>; })}<tr><th scope="row">Any game</th><td>{done.filter((play) => play.status === "solved").length} of {done.length}</td><td>{done.filter((play) => play.status === "solved" && perfect(play.score as GameScore)).length}</td><td>{all.current}</td><td>{all.best}</td></tr></tbody></table> : <p>Nothing finished yet. <Link href="/games">Play today’s puzzles</Link>.</p>}</section>
      {made.length ? <section><h2>Your prints</h2><p>Every Overprint you’ve finished, just as you left it. Only you can see these.</p><ul className="you-prints">{made.map((item) => <li key={item.key}><Link href={editionPath("overprint", item.key)}><GameArt svg={finishedPrint(item.puzzle, item.placements, `print${item.key}`, 40, inks)} label={`Your print of Overprint ${item.label}`} /><span>{item.label}</span></Link></li>)}</ul></section> : null}
      {money ? <section><h2>Achievements</h2><ul className="you-badges">{(Object.keys(achievements) as AchievementId[]).map((id) => <li key={id} className={have.has(id) ? "" : "is-waiting"}><GameArt svg={badge(id)} /><strong>{achievements[id].name}</strong><span>{have.has(id) ? achievements[id].how : `Not yet: ${achievements[id].how.charAt(0).toLowerCase()}${achievements[id].how.slice(1)}`}</span></li>)}</ul></section> : null}
      {money ? <section><h2>Rewards</h2><WalletPanel picas={money.picas} conversion={settings.rewards.conversion.active ? { rate: settings.rewards.conversion.picasPerCredit, minimum: settings.rewards.conversion.minimumCredits, daily: settings.rewards.conversion.dailyCredits } : null}
        shop={money.catalog.map((item) => ({ id: item.id, name: item.name, description: item.description, cost: item.costPicas, inks: item.kind === "inks" ? inksOf(item.grant) : undefined, owned: item.perPerson !== null && money.owned.filter((mine) => mine.catalogId === item.id).length >= item.perPerson }))}
        owned={money.owned.map((item) => ({ id: item.id, name: String(item.receipt.name), kind: String(item.receipt.kind), worn: item.usedFor === "worn", bought: day(item.createdAt), inks: item.receipt.kind === "inks" ? inksOf(item.receipt.grant) : undefined, used: item.receipt.kind === "streak" && item.usedFor ? `Mended ${games[item.usedFor.split(":")[0] as "alibi"].name}, ${longDay(item.usedFor.split(":")[1])}` : null }))} />
        <details className="you-history"><summary>Everything earned and spent</summary>{money.entries.length ? <table className="you-stats"><thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">Amount</th></tr></thead><tbody>{money.entries.map((entry) => <tr key={entry.id}><td>{day(entry.createdAt)}</td><td>{entry.reason}</td><td>{entry.amount > 0 ? "+" : "−"}{Math.abs(entry.amount)} {entry.balance === "xp" ? "experience" : "Picas"}</td></tr>)}</tbody></table> : <p>Nothing yet.</p>}</details></section> : null}
      {done.length ? <section><h2>Recent puzzles</h2><ul className="games-list">{done.slice(0, 12).map((play) => <li key={play.id}><Link href={editionPath(play.game as "alibi", play.slug ?? play.number!)}><strong>{play.number ? `#${play.number}` : "Special"}</strong><span>{games[play.game as "alibi"].name}</span><span>{play.date ? longDay(play.date) : ""}</span><span>{sentence(outcome(play.score as GameScore))}</span></Link></li>)}</ul></section> : null}
    </div>
  );
}
