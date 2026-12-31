import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalAccountId } from "@/lib/auth";
import { shelf } from "@/lib/store/library";
import { listing, standingOf } from "@/lib/store/service";

export const metadata: Metadata = { title: "Your games", robots: { index: false } };
export default async function LibraryPage() {
  const user = await getOptionalAccountId(); if (!user) redirect("/sign-in?redirect_url=/games/store/library");
  const games = (await Promise.all((await shelf(user)).map(async (row) => { const one = listing(row.content); return one ? { ...row, one, who: await standingOf(one, user) } : null; }))).filter((row) => row !== null);
  return (
    <main id="main-content" className="library"><h1>Your games</h1>
      {games.length ? <ul>{games.map(({ one, who, seconds, finishedAt }) => <li key={one.content.id}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized */}
        <img src={one.about.art.wide} alt="" width={1920} height={1080} /><div><h2><Link href={`/games/store/${one.content.slug}`}>{one.about.name}</Link></h2><p>{one.about.part}. {finishedAt ? "You’ve finished it." : seconds ? `${Math.max(1, Math.round(seconds / 60))} ${Math.round(seconds / 60) > 1 ? "minutes" : "minute"} played.` : "Not started yet."}</p>
          {who.can === "play" ? <Link className="add__main" href={`/games/store/${one.content.slug}/play`}>{seconds && !finishedAt ? "Continue" : "Play now"}</Link> : <p>The free week has ended. Your place is kept, and <Link href="/plus">NJC+</Link> opens it again.</p>}</div></li>)}</ul>
        : <p>Nothing here yet. <Link href="/games/store">Find a game in the store</Link> and add it to your account.</p>}
    </main>
  );
}
