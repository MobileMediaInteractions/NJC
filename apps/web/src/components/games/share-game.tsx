"use client";

import { useState } from "react";
import { ShareOptions, type ShareEvent } from "@/components/share/share-options";
import { count } from "@/components/games/measure";
import { games, type GameId } from "@/games/registry";
import { challengeText, editionLabel, resultText } from "@/games/share-text";
import type { GameScore } from "@/games/score";

const shapes = { square: "Square", wide: "Wide", story: "Tall" } as const;
type Shape = keyof typeof shapes;
const sizes = { square: [1080, 1080], wide: [1200, 630], story: [1080, 1920] } as const;

/** Two choices: invite somebody without a word about yourself, or show how it went. */
export function ShareGame({ game, edition, number, title, url, cardVersion, score, start }: { game: GameId; edition: string; number: number | null; title: string | null; url: string; cardVersion: string; score: GameScore | null; start: "challenge" | "result" }) {
  const name = { game, number, title }, label = editionLabel(name), [mode, setMode] = useState(score ? start : "challenge"), [shape, setShape] = useState<Shape>("square");
  const [words, setWords] = useState({ challenge: challengeText(name), result: score ? resultText(name, score) : "" }), [page, setPage] = useState<{ url: string } | null>(null), [asking, setAsking] = useState(false), [said, setSaid] = useState("");
  const api = `/api/v1/games/${game}/${edition}`, picture = mode === "result" ? `${api}/picture?format=${shape}` : `/social/games/${cardVersion}/${shape}/${game}/${edition}`;
  const link = mode === "result" && page ? page.url : `${url}?from=friend`;
  const onEvent = (event: ShareEvent) => count(game, `share_${event}`);
  async function makePage() { const response = await fetch(`${api}/result`, { method: "POST" }).catch(() => null), json = await response?.json().catch(() => null); if (response?.ok) { setPage({ url: json.data.url }); setAsking(false); setSaid("Your result page is live. Sharing now uses its link."); count(game, "result_page"); } else setSaid(json?.error?.message ?? "The page couldn’t be made. Try again."); }
  async function removePage() { const response = await fetch(`${api}/result`, { method: "DELETE" }).catch(() => null); if (response?.ok) { setPage(null); setSaid("Result page removed. Apps that already showed a preview may keep their copy for a while."); } else setSaid("The page couldn’t be removed. Try again."); }
  return (
    <div className="share-game">
      {score ? <div className="share-game__modes" role="tablist" aria-label="What to share">{(["challenge", "result"] as const).map((value) => <button key={value} type="button" role="tab" id={`share-${value}`} aria-controls="share-panel" aria-selected={mode === value} onClick={() => { setMode(value); setSaid(""); }}>{value === "challenge" ? "Challenge a friend" : "Share my result"}</button>)}</div> : <h2 className="share-game__title">Challenge a friend</h2>}
      <div id="share-panel" role={score ? "tabpanel" : undefined} aria-labelledby={score ? `share-${mode}` : undefined} className="share-game__panel">
        <div className={`share-game__picture is-${shape}`}>
          {/* A private, uncached picture: the image optimiser must not store it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={picture} src={picture} width={sizes[shape][0]} height={sizes[shape][1]} alt={mode === "result" ? `Picture for ${label}: ${words.result.split("\n")[0].split(": ")[1]}` : `Cover art for ${games[game].name} with the words ${games[game].invite}`} />
          <fieldset><legend className="sr-only">Picture shape</legend>{(Object.keys(shapes) as Shape[]).map((value) => <label key={value}><input type="radio" name="share-shape" checked={shape === value} onChange={() => setShape(value)} />{shapes[value]}</label>)}</fieldset>
        </div>
        <div className="share-game__words">
          <label>Your message<textarea rows={3} maxLength={400} value={words[mode]} onChange={(event) => setWords({ ...words, [mode]: event.target.value })} /></label>
          <p className="share-game__note">{mode === "challenge" ? "Doesn’t say you’ve played or how it went. Your friend opens this same puzzle, with no sign-in." : "Shows the score, never the solution. The link opens this same puzzle, any day."}</p>
          <ShareOptions key={mode} content={{ url: link, title: label, text: words[mode].trim() || label }} picture={{ url: picture, name: `courier-${game}-${edition}-${mode}-${shape}.png`, alt: label, width: sizes[shape][0], height: sizes[shape][1] }} onEvent={onEvent} />
          {mode === "result" ? <div className="share-game__page">
            {page ? <p>Your result has its own page. <button type="button" onClick={() => void removePage()}>Remove it</button></p>
              : asking ? <><p>This makes a public page anyone with the link can open. It shows only: {label}, {words.result.split("\n")[0].split(": ")[1].toLowerCase()}, and the date you finished. No name, no account, no moves. You can remove it here, and it goes by itself after a while.</p><div className="game-actions"><button type="button" className="is-main" onClick={() => void makePage()}>Make the page</button><button type="button" onClick={() => setAsking(false)}>Not now</button></div></>
              : <p>Want the score in the link preview too? <button type="button" onClick={() => setAsking(true)}>Make a result page</button></p>}
          </div> : null}
          <p className="game-said" role="status">{said}</p>
        </div>
      </div>
    </div>
  );
}
