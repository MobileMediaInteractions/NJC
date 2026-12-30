import Image from "@/components/njc-plus/plus-image";
import Link from "next/link";
import { HoverPreview } from "@/components/njc-plus/hover-preview";
import { plusArrival, plusDuration, plusFacts, plusHref, plusKindName, type PlusItem, type PlusProgress } from "@/lib/njc-plus-item";

export type BandForm = "feature" | "row" | "sound" | "words" | "dates";

/**
 * A band shows titles in the form that suits them: a lead frame and its
 * companions for things you watch, a running order for things you hear,
 * headlines for things you read, dates for things not out yet.
 */
export function Band({ title, items, href, studioPreview, progress, note, limit, form }: { title: string; items: PlusItem[]; href?: string; studioPreview: boolean; progress?: Map<string, PlusProgress>; note?: string; limit?: number; form?: BandForm }) {
  if (!items.length) return null;
  const formats = new Set(items.map((item) => item.format));
  const shape: BandForm = form ?? (formats.size === 1 && formats.has("audio") ? "sound" : formats.size === 1 && formats.has("article") && !items.some((item) => item.container) ? "words" : "feature");
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <section className="band">
      <header><h2>{title}</h2>{note ? <p>{note}</p> : null}{href && items.length > shown.length ? <Link href={plusHref(href, studioPreview)}>All {items.length}<span className="sr-only"> in {title}</span></Link> : null}</header>
      {shape === "sound" ? <SoundList items={shown} studioPreview={studioPreview} progress={progress} />
        : shape === "words" ? <WordList items={shown} studioPreview={studioPreview} />
          : shape === "dates" ? <DateList items={shown} studioPreview={studioPreview} />
            : shape === "row" ? <Frames items={shown} studioPreview={studioPreview} progress={progress} compact />
              : <Feature items={shown} studioPreview={studioPreview} progress={progress} />}
    </section>
  );
}

function Feature({ items, studioPreview, progress }: { items: PlusItem[]; studioPreview: boolean; progress?: Map<string, PlusProgress> }) {
  const lead = items.slice(0, 1), beside = items.slice(1, 4), rest = items.slice(4);
  return (
    <>
      <ul className="feature" data-count={Math.min(items.length, 4)}>{[...lead, ...beside].map((item, index) => <li key={item.id}><Frame item={item} studioPreview={studioPreview} progress={progress?.get(item.id)} summary={index === 0} /></li>)}</ul>
      {rest.length ? <Frames items={rest} studioPreview={studioPreview} progress={progress} /> : null}
    </>
  );
}

function DateList({ items, studioPreview }: { items: PlusItem[]; studioPreview: boolean }) {
  return <ol className="dates">{items.map((item) => <li key={item.id}><p>{item.arrivesAt ? <time dateTime={item.arrivesAt}>{plusArrival(item)}</time> : plusArrival(item)}</p><h3><Link href={plusHref(`/plus/${item.slug}`, studioPreview)}>{item.title}</Link></h3><span>{plusKindName(item.kind)}{item.hasTrailer ? ", trailer" : ""}</span></li>)}</ol>;
}

export function Frames({ items, studioPreview, progress, compact }: { items: PlusItem[]; studioPreview: boolean; progress?: Map<string, PlusProgress>; compact?: boolean }) {
  return <ul className="frames" data-compact={compact || undefined}>{items.map((item) => <li key={item.id}><Frame item={item} studioPreview={studioPreview} progress={progress?.get(item.id)} /></li>)}</ul>;
}

export function Frame({ item, studioPreview, progress, summary }: { item: PlusItem; studioPreview: boolean; progress?: PlusProgress; summary?: boolean }) {
  return (
    <article className="frame" data-preview={item.preview ? "" : undefined}>
      <div className="frame__art">
        {item.image ? <Image src={item.image} alt={item.imageAlt} fill sizes="(min-width: 75rem) 33vw, (min-width: 40rem) 50vw, 100vw" /> : <span aria-hidden="true">{item.title}</span>}
        {item.preview ? <HoverPreview src={item.preview} /> : null}
        <ProgressLine progress={progress} />
      </div>
      <div className="frame__text">
      <h3><Link href={plusHref(`/plus/${item.slug}`, studioPreview)}>{item.title}</Link></h3>
      <p data-live={item.isLive || undefined}>{remaining(progress) ?? plusFacts(item)}{studioPreview && item.status !== "published" ? ` (${item.status})` : ""}</p>
      {summary && item.summary ? <p className="frame__summary">{item.summary}</p> : null}
      </div>
    </article>
  );
}

export function SoundList({ items, studioPreview, progress }: { items: PlusItem[]; studioPreview: boolean; progress?: Map<string, PlusProgress> }) {
  return (
    <ol className="sound">{items.map((item) => (
      <li key={item.id}>
        <div className="sound__art">{item.image ? <Image src={item.image} alt="" fill sizes="6rem" /> : null}</div>
        <div><h3><Link href={plusHref(`/plus/${item.slug}`, studioPreview)}>{item.title}</Link></h3>{item.summary ? <p>{item.summary}</p> : null}{item.companionTo ? <p>Companion to {item.companionTo}</p> : null}</div>
        <span>{remaining(progress?.get(item.id)) ?? (item.container ? plusFacts(item) : plusDuration(item.durationMs) ?? plusFacts(item))}</span>
      </li>
    ))}</ol>
  );
}

export function WordList({ items, studioPreview }: { items: PlusItem[]; studioPreview: boolean }) {
  return (
    <ul className="words">{items.map((item) => (
      <li key={item.id}><h3><Link href={plusHref(`/plus/${item.slug}`, studioPreview)}>{item.title}</Link></h3>{item.summary ? <p>{item.summary}</p> : null}{item.format === "article" ? null : <p>{plusFacts(item)}</p>}</li>
    ))}</ul>
  );
}

function share(progress?: PlusProgress) {
  if (!progress || progress.completed || !progress.durationMs || progress.positionMs < 5_000) return null;
  return Math.min(1, progress.positionMs / progress.durationMs);
}
export function ProgressLine({ progress }: { progress?: PlusProgress }) {
  const value = share(progress);
  return value === null ? null : <i className="progress-line" style={{ "--played": value } as React.CSSProperties} />;
}
export function remaining(progress?: PlusProgress) {
  if (progress?.completed) return "Finished";
  return share(progress) === null ? null : `${plusDuration(progress!.durationMs! - progress!.positionMs)} left`;
}
