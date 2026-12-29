"use client";

import Link from "next/link";
import { useState } from "react";
import { plusDuration, plusFacts, type PlusItem, type PlusProgress } from "@/lib/njc-plus-item";

type Entry = { item: PlusItem; progress: PlusProgress };

export function HistoryList({ entries: initial }: { entries: Entry[] }) {
  const [entries, setEntries] = useState(initial);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  async function remove(contentId: string | null) {
    const before = entries;
    setError(""); setConfirming(false);
    setEntries(contentId ? entries.filter((entry) => entry.item.id !== contentId) : []);
    const response = await fetch("/api/v1/plus/progress", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(contentId ? { contentId } : { all: true }) }).catch(() => null);
    if (!response?.ok) { setEntries(before); setError("Your history was not changed. Try again."); }
  }
  if (!entries.length) return <><p className="plus-none" role="status">Nothing here yet. Titles you start will show up so you can pick them back up.</p>{error ? <p className="plus-error" role="alert">{error}</p> : null}</>;
  return (
    <>
      <ul className="rows">{entries.map(({ item, progress }) => (
        <li key={item.id}>
          <div><h2><Link href={`/plus/${item.slug}`}>{item.title}</Link></h2><p>{plusFacts(item)}</p></div>
          <span>{progress.completed ? "Finished" : progress.durationMs ? `${plusDuration(Math.max(0, progress.durationMs - progress.positionMs))} left` : "Started"}</span>
          <button type="button" onClick={() => void remove(item.id)}>Remove<span className="sr-only"> {item.title}</span></button>
        </li>
      ))}</ul>
      {error ? <p className="plus-error" role="alert">{error}</p> : null}
      <div className="dial__actions">{confirming
        ? <><button type="button" className="plus-button" onClick={() => void remove(null)}>Yes, clear everything</button><button type="button" className="plus-button is-quiet" onClick={() => setConfirming(false)}>Keep history</button></>
        : <button type="button" className="plus-button is-quiet" onClick={() => setConfirming(true)}>Clear history</button>}</div>
    </>
  );
}
