"use client";

import Image from "@/components/njc-plus/plus-image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HoverPreview } from "@/components/njc-plus/hover-preview";
import { ListButton } from "@/components/njc-plus/list-button";
import { plusAction, plusFacts, plusHref, type PlusItem } from "@/lib/njc-plus-item";

/**
 * The opening of NJC+: one programme fills the stage, and a scale of
 * programmes slides past a fixed needle to change it. Scrolling, clicking,
 * swiping and arrow keys all tune the same way.
 */
export function Dial({ items, savedIds, canSave, studioPreview, fallbackArt }: { items: PlusItem[]; savedIds: string[]; canSave: boolean; studioPreview: boolean; fallbackArt: string }) {
  const [tuned, setTuned] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const scale = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const item = items[tuned]!;

  const tuneTo = useCallback((index: number) => {
    setTuned(index);
    setSeen((current) => current.has(index) ? current : new Set([...current, index]));
  }, []);
  const read = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const node = scale.current;
      const width = (node?.firstElementChild as HTMLElement | null)?.offsetWidth;
      if (!node || !width) return;
      tuneTo(Math.min(items.length - 1, Math.max(0, Math.round(node.scrollLeft / width))));
    });
  }, [items.length, tuneTo]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function go(index: number, focus = false) {
    const button = scale.current?.children[index] as HTMLElement | undefined;
    if (!button || !scale.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scale.current.scrollTo({ left: button.offsetWidth * index, behavior: calm ? "auto" : "smooth" });
    if (focus) button.focus({ preventScroll: true });
  }
  function onKey(event: React.KeyboardEvent) {
    const next = { ArrowRight: tuned + 1, ArrowLeft: tuned - 1, Home: 0, End: items.length - 1 }[event.key];
    if (next === undefined || next < 0 || next >= items.length) return;
    event.preventDefault();
    go(next, true);
  }

  return (
    <section className="dial" aria-label="On NJC+" data-preview="">
      <div className="dial__art" aria-hidden="true">
        {items.map((entry, index) => seen.has(index) || index === tuned + 1 ? (
          <Image key={entry.id} src={entry.backdrop ?? entry.image ?? fallbackArt} alt="" fill sizes="(min-width: 60rem) 72vw, 100vw" priority={index === 0} data-on={index === tuned || undefined} />
        ) : null)}
        {item.preview ? <HoverPreview key={item.id} src={item.preview} /> : null}
      </div>
      <div className="dial__copy" id="dial-programme" role={items.length > 1 ? "tabpanel" : undefined} aria-labelledby={items.length > 1 ? `dial-${item.id}` : undefined}>
        <PlusTitle item={item} as="h1" key={item.id} />
        <p className="dial__facts" data-live={item.isLive || undefined}>{plusFacts(item)}</p>
        {item.summary ? <p className="dial__summary">{item.summary}</p> : null}
        <div className="dial__actions">
          <Link className="plus-button" href={plusHref(`/plus/${item.slug}`, studioPreview)}>{plusAction(item)}<span className="sr-only">: {item.title}</span></Link>
          <ListButton key={item.id} contentId={item.id} title={item.title} saved={savedIds.includes(item.id)} enabled={canSave} />
        </div>
      </div>
      {items.length > 1 ? (
        <div className="dial__scale" ref={scale} role="tablist" aria-label="Choose a programme" onScroll={read} onKeyDown={onKey}>
          {items.map((entry, index) => (
            <button key={entry.id} id={`dial-${entry.id}`} type="button" role="tab" aria-selected={index === tuned} aria-controls="dial-programme" tabIndex={index === tuned ? 0 : -1} onClick={() => go(index)}><span>{entry.title}</span></button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Uses the title's own artwork lettering when the desk has supplied it. */
export function PlusTitle({ item, as: Tag }: { item: Pick<PlusItem, "title" | "titleLogo">; as: "h1" | "h2" }) {
  if (item.titleLogo) return <Tag className="plus-title is-logo"><Image src={item.titleLogo.url} alt={item.titleLogo.alt} width={640} height={240} unoptimized /></Tag>;
  const size = item.title.length > 46 ? "long" : item.title.length > 24 ? "medium" : "short";
  return <Tag className="plus-title" data-length={size}>{item.title}</Tag>;
}
