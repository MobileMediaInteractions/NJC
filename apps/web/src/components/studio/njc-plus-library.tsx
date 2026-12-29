"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { premiumStatusLabel } from "@/lib/njc-plus-contract";
import { plusBands, plusKindName } from "@/lib/njc-plus-item";

export type LibraryRow = { id: string; slug: string; title: string; kind: string; status: string; parentId: string | null; place: string; episodes: number; note: string; changed: string; changedAt: string };
const tabs = [
  { value: "all", label: "Everything", statuses: ["draft", "review", "approved", "scheduled", "published", "unpublished"] },
  { value: "draft", label: "Drafts", statuses: ["draft"] },
  { value: "review", label: "In review", statuses: ["review", "approved"] },
  { value: "scheduled", label: "Scheduled", statuses: ["scheduled"] },
  { value: "published", label: "Published", statuses: ["published"] },
  { value: "down", label: "Taken down", statuses: ["unpublished"] },
  { value: "archived", label: "Archived", statuses: ["archived"] },
];
const pageSize = 40;

export function NjcPlusLibrary({ rows }: { rows: LibraryRow[] }) {
  const params = useSearchParams();
  const [tab, setTab] = useState(tabs.find((item) => item.value === params.get("show"))?.value ?? "all");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [band, setBand] = useState(params.get("format") ?? "");
  const [sort, setSort] = useState(params.get("sort") ?? "changed");
  const [limit, setLimit] = useState(pageSize);
  const words = useDeferredValue(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const names = useMemo(() => new Map(rows.map((row) => [row.id, row.title])), [rows]);

  function remember(change: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(change)) { if (value) url.searchParams.set(key, value); else url.searchParams.delete(key); }
    window.history.replaceState(null, "", url);
    setLimit(pageSize);
  }
  const statuses = tabs.find((item) => item.value === tab)!.statuses;
  const kinds = plusBands.find((item) => item.id === band)?.kinds as readonly string[] | undefined;
  const filtered = Boolean(words.length || band);
  // Episodes sit under their show until someone searches or filters for them.
  const visible = rows.filter((row) => statuses.includes(row.status) && (!kinds || kinds.includes(row.kind) || row.kind === `${band === "podcasts" ? "podcast_episode" : ""}`)
    && (tab !== "all" || filtered || !row.parentId || !names.has(row.parentId))
    && words.every((word) => `${row.title} ${row.slug} ${row.parentId ? names.get(row.parentId) ?? "" : ""}`.toLowerCase().includes(word)));
  if (sort === "title") visible.sort((left, right) => left.title.localeCompare(right.title));

  return (
    <div className="queue">
      <div className="queue__tabs" role="group" aria-label="Status">{tabs.map((item) => <button key={item.value} type="button" aria-pressed={tab === item.value} onClick={() => { setTab(item.value); remember({ show: item.value === "all" ? "" : item.value }); }}>{item.label} <span>{rows.filter((row) => item.statuses.includes(row.status)).length}</span></button>)}</div>
      <div className="queue__filters">
        <input type="search" aria-label="Find a title" placeholder="Find a title" value={query} onChange={(event) => { setQuery(event.target.value); remember({ q: event.target.value }); }} />
        <select aria-label="Format" value={band} onChange={(event) => { setBand(event.target.value); remember({ format: event.target.value }); }}><option value="">All formats</option>{plusBands.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={(event) => { setSort(event.target.value); remember({ sort: event.target.value === "changed" ? "" : event.target.value }); }}><option value="changed">Recently changed</option><option value="title">Title</option></select>
      </div>
      {visible.length ? (
        <div className="queue__table"><table>
          <thead><tr><th scope="col">Title</th><th scope="col">Format</th><th scope="col">Status</th><th scope="col">Changed</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.slice(0, limit).map((row) => (
            <tr key={row.id}>
              <td><Link href={`/studio/njc-plus/content/${row.id}`}>{row.title}</Link>{row.parentId && names.has(row.parentId) ? <small>{names.get(row.parentId)}{row.place ? `, ${row.place}` : ""}</small> : row.episodes ? <small>{row.episodes} {row.episodes === 1 ? "episode or extra" : "episodes and extras"}</small> : null}</td>
              <td>{plusKindName(row.kind)}</td>
              <td>{premiumStatusLabel(row.status)}{row.note ? <small>{row.note}</small> : null}</td>
              <td><time dateTime={row.changedAt}>{row.changed}</time></td>
              <td><div><a href={`/plus/${row.slug}?preview=studio`} target="_blank" rel="noreferrer">Preview<span className="sr-only"> {row.title}</span></a></div></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="desk-none">{filtered ? "No title matches." : tab === "all" ? "The library is empty. Add the first title to begin." : "Nothing here."}</p>}
      {visible.length > limit ? <Button variant="outline" onClick={() => setLimit((current) => current + pageSize)}>Show {Math.min(pageSize, visible.length - limit)} more of {visible.length}</Button> : null}
    </div>
  );
}
