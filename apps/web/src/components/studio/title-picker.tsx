"use client";

import { useId, useState } from "react";
import type { GuidedOption } from "@/components/studio/guided-selectors";

/** Type to find an NJC+ title in a list already on the page. */
export function TitlePicker({ label, options, exclude = [], onPick }: { label: string; options: GuidedOption[]; exclude?: string[]; onPick: (id: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = options.filter((option) => !exclude.includes(option.value) && words.every((word) => `${option.label} ${option.description ?? ""}`.toLowerCase().includes(word))).slice(0, 30);
  return (
    <div className="desk-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input id={id} type="search" value={query} placeholder={label} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-results`} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} />
      {open ? (
        <ul id={`${id}-results`}>
          {matches.map((option) => <li key={option.value}><button type="button" onClick={() => { onPick(option.value); setQuery(""); setOpen(false); }}><strong>{option.label}</strong>{option.description ? <span>{option.description}</span> : null}</button></li>)}
          {!matches.length ? <li><p>{options.length ? "No other title matches." : "There are no titles yet."}</p></li> : null}
        </ul>
      ) : null}
    </div>
  );
}

/** Titles in order, with controls to reorder and remove. */
export function TitleOrder({ ids, options, onChange }: { ids: string[]; options: GuidedOption[]; onChange: (ids: string[]) => void }) {
  const move = (index: number, by: number) => { const next = [...ids]; const [item] = next.splice(index, 1); next.splice(index + by, 0, item!); onChange(next); };
  return (
    <ol className="desk-list">{ids.map((id, index) => {
      const option = options.find((item) => item.value === id);
      const name = option?.label ?? "Title no longer in the library";
      return (
        <li key={id}>
          <strong>{name}</strong>
          <OrderButtons index={index} total={ids.length} name={name} onMove={(by) => move(index, by)} onRemove={() => onChange(ids.filter((item) => item !== id))} />
          {option?.description ? <span>{option.description}</span> : null}
        </li>
      );
    })}</ol>
  );
}

export function OrderButtons({ index, total, name, onMove, onRemove }: { index: number; total: number; name: string; onMove: (by: number) => void; onRemove: () => void }) {
  return (
    <span className="composer__order">
      <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>Up</button>
      <button type="button" disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>Down</button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>
    </span>
  );
}
