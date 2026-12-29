"use client";

import { useEffect, useId, useState } from "react";
import type { StudioSearchResult } from "@/app/api/v1/studio/search/route";

export type PickedItem = { kind: "story" | "live"; id: string; title: string };

/** Search-as-you-type over published stories (and live coverage). Nobody should have to copy an id. */
export function StoryPicker({ label, onPick, exclude = [], live = false }: { label: string; onPick: (item: PickedItem) => void; exclude?: string[]; live?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ results: StudioSearchResult[]; status: "loading" | "ready" | "error" }>({ results: [], status: "loading" });

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const load = async (scope: string) => {
          const response = await fetch(`/api/v1/studio/search?scope=${scope}&q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
          if (!response.ok) throw new Error("search failed");
          return (await response.json()).data as StudioSearchResult[];
        };
        const [stories, events] = await Promise.all([load("published-stories"), live ? load("live") : []]);
        setState({ results: [...events, ...stories], status: "ready" });
      } catch { if (!controller.signal.aborted) setState({ results: [], status: "error" }); }
    }, query ? 180 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query, live]);

  const results = state.results.filter((item) => !exclude.includes(item.id));
  return (
    <div className="desk-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input id={id} type="search" value={query} placeholder={label} autoComplete="off" onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} aria-expanded={open} aria-controls={`${id}-results`} role="combobox" aria-autocomplete="list" />
      {open ? (
        <ul id={`${id}-results`}>
          {results.map((item) => (
            <li key={item.id}><button type="button" onClick={() => { onPick({ kind: item.kind === "live" ? "live" : "story", id: item.id, title: item.title }); setQuery(""); setOpen(false); }}><strong>{item.title}</strong><span>{item.detail}</span></button></li>
          ))}
          {!results.length ? <li><p>{state.status === "loading" ? "Loading stories" : state.status === "error" ? "The story list could not be loaded." : "No published story matches."}</p></li> : null}
        </ul>
      ) : null}
    </div>
  );
}
