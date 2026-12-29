"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameArt } from "@/components/games/art-image";
import { studioSections, type StudioSection } from "@/components/studio-games/sections";

export type Tile = { href: string; title: string; note: string; art?: string; warn?: boolean };
/**
 * Two directions and nothing else: up and down choose a section, left and right
 * move along what is in it. The chosen row always sits on the same line of the screen.
 */
export function SpatialHome({ tiles }: { tiles: Record<StudioSection, Tile[]> }) {
  const [at, setAt] = useState(0), [across, setAcross] = useState(0), list = useRef<HTMLUListElement>(null), row = useRef<HTMLUListElement>(null), wheel = useRef(0), moved = useRef(false);
  const section = studioSections[at], items = tiles[section.id];
  const go = useCallback((next: number) => { setAt((now) => { const value = Math.max(0, Math.min(studioSections.length - 1, next)); if (value !== now) setAcross(0); return value; }); }, []);
  useEffect(() => { if (moved.current) list.current?.querySelectorAll<HTMLElement>("[data-section]")[at]?.focus({ preventScroll: true }); }, [at]);
  function keys(event: React.KeyboardEvent) {
    const inRow = row.current?.contains(event.target as Node);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); moved.current = true; go(at + (event.key === "ArrowDown" ? 1 : -1)); }
    else if (event.key === "Home" || event.key === "End") { event.preventDefault(); moved.current = true; go(event.key === "Home" ? 0 : studioSections.length - 1); }
    else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault(); const next = inRow ? across + (event.key === "ArrowRight" ? 1 : -1) : event.key === "ArrowRight" ? across : -1;
      if (next < 0) { list.current?.querySelectorAll<HTMLElement>("[data-section]")[at]?.focus({ preventScroll: true }); return; }
      const index = Math.min(items.length - 1, next), tile = row.current?.querySelectorAll<HTMLElement>("a")[index]; setAcross(index); tile?.focus({ preventScroll: true }); tile?.scrollIntoView({ block: "nearest", inline: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
  return (
    <div className="gs-home" onKeyDown={keys} onWheel={(event) => { if (Math.abs(event.deltaY) < Math.abs(event.deltaX) || window.innerWidth < 900) return; const now = event.timeStamp; if (now - wheel.current < 170 || Math.abs(event.deltaY) < 12) return; wheel.current = now; moved.current = false; go(at + Math.sign(event.deltaY)); }}>
      <nav aria-label="Games Studio sections" className="gs-home__list"><ul ref={list} style={{ "--at": at } as React.CSSProperties}>{studioSections.map((item, index) => <li key={item.id}><Link data-section href={`/studio/games/${item.id}`} className={index === at ? "is-at" : ""} style={{ "--far": Math.min(4, Math.abs(index - at)) } as React.CSSProperties} aria-describedby={index === at ? "gs-about" : undefined} onFocus={() => go(index)} onMouseEnter={() => { if (window.matchMedia("(hover: hover)").matches && Math.abs(index - at) > 0) { moved.current = false; } }} onClick={(event) => { if (index !== at && window.innerWidth >= 900) { event.preventDefault(); moved.current = true; go(index); } }}>{item.name}</Link></li>)}</ul></nav>
      <section className="gs-home__stage" aria-label={section.name}>
        <p id="gs-about">{section.about}</p>
        <ul ref={row} key={section.id}>{items.map((tile, index) => <li key={tile.href + tile.title}><Link href={tile.href} onFocus={() => setAcross(index)} className={tile.warn ? "is-warning" : ""}>{tile.art ? <GameArt svg={tile.art} /> : null}<strong>{tile.title}</strong><span>{tile.note}</span></Link></li>)}</ul>
      </section>
      <p className="gs-home__help">Arrow keys move. Enter opens.</p>
    </div>
  );
}
