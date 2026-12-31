"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** What a game's own file must provide. Everything else about it is its own business. */
type Mounted = { dispose(): void };
type GameFile = { mount(place: HTMLElement, options: { files: string; saves: string; leave(): void }): Promise<Mounted> };
type State = "opening" | "playing" | "signed-out" | "locked" | "failed";
const words: Record<Exclude<State, "playing">, string> = {
  opening: "Opening", "signed-out": "Your account was signed out. Sign in again to keep playing.", locked: "Your account doesn’t include this title any more.",
  failed: "This didn’t open. Check your connection, then try again. Your place is safe.",
};
/** Holds a game, keeps its short pass fresh, and says plainly when something is wrong. */
export function InteractivePlayer({ slug, title, preview, back: home }: { slug: string; title: string; preview: boolean; /** Where leaving goes. The title page unless something else opened the game. */ back?: string }) {
  const router = useRouter(), place = useRef<HTMLDivElement>(null), [state, setState] = useState<State>("opening"), [attempt, setAttempt] = useState(0);
  const query = preview ? "?preview=studio" : "", back = home ?? `/plus/${slug}${query}`;
  useEffect(() => {
    let over = false, game: Mounted | null = null, timer: ReturnType<typeof setTimeout> | undefined; const base = `/api/v1/plus/interactive/${slug}`, stage = place.current!;
    const pass = async () => { const response = await fetch(`${base}/pass${query}`, { method: "POST" }); if (!response.ok) throw new Error(String(response.status)); return ((await response.json()) as { data: { files: string; minutes: number } }).data; };
    const fresh = (minutes: number) => { timer = setTimeout(() => { pass().then((next) => { if (!over) fresh(next.minutes); }, () => { if (!over) fresh(1); }); }, minutes * 30_000); };
    (async () => {
      const { files, minutes } = await pass(); if (over) return; fresh(minutes);
      const file = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${files}/game.js`)) as GameFile; if (over) return;
      const mounted = await file.mount(stage, { files, saves: `${base}/save${query}`, leave: () => router.push(back) }); if (over) mounted.dispose(); else { game = mounted; setState("playing"); }
    })().catch((error: unknown) => { if (over) return; const code = error instanceof Error ? error.message : ""; setState(code === "401" ? "signed-out" : code === "403" || code === "404" ? "locked" : "failed"); });
    return () => { over = true; clearTimeout(timer); game?.dispose(); stage.replaceChildren(); };
  }, [slug, query, back, attempt, router]);
  return (
    <div className="plus-play">
      <div ref={place} className="plus-play__stage" aria-label={title} role="application" />
      {state !== "playing" ? <div className="plus-play__word" role="status"><p>{words[state]}</p><div>
        {state === "failed" ? <button type="button" className="plus-button" onClick={() => { setState("opening"); setAttempt(attempt + 1); }}>Try again</button> : null}
        {state === "signed-out" ? <Link className="plus-button" href={`/sign-in?redirect_url=${encodeURIComponent(home ?? `/plus/${slug}`)}`}>Sign in</Link> : null}
        <Link className="plus-button is-quiet" href={back}>Back to the title page</Link>
      </div></div> : null}
    </div>
  );
}
