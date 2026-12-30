"use client";

import Image from "@/components/njc-plus/plus-image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PlatformIntroPresentation, TimelineSegment } from "@harborline/media-player";
import { PlusTitle } from "@/components/njc-plus/dial";
import { ListButton } from "@/components/njc-plus/list-button";
import { NjcPlusMediaPlayer } from "@/components/njc-plus/media-player";
import { YoutubeFrame } from "@/components/njc-plus/youtube-frame";
import { youtubeVideoId } from "@/lib/youtube";
import { plusDuration, plusFacts, type PlusItem } from "@/lib/njc-plus-item";

export type PlusPlayback = {
  src: string; captionsUrl: string | null; positionMs: number; completed: boolean;
  segments: TimelineSegment[]; intro: PlatformIntroPresentation | null; notice: string | null;
};

/** The top of a title page. Pressing play turns the same stage into the player. */
export function TitleStage({ item, art, playback, trailer, readHref, primary, saved, canSave, next, notes = [] }: {
  item: PlusItem; art: string; playback: PlusPlayback | null; trailer: { src: string; poster: string | null; captionsUrl: string | null } | null;
  readHref: string | null; primary: { href: string; label: string } | null; saved: boolean; canSave: boolean; next: { title: string; href: string; image: string | null } | null; notes?: string[];
}) {
  const [showing, setShowing] = useState<"program" | "trailer" | null>(null);
  const [restart, setRestart] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const opened = useRef(false);
  // Follows what was just watched, so closing the player leaves the right place to resume from.
  const [position, setPosition] = useState({ ms: playback?.positionMs ?? 0, completed: playback?.completed ?? false });
  const resume = playback && !position.completed && position.ms > 5_000 ? position.ms : 0;
  const verb = item.format === "audio" ? "Listen" : "Watch";

  useEffect(() => {
    if (showing) { opened.current = true; stage.current?.focus({ preventScroll: true }); stage.current?.scrollIntoView({ block: "start", behavior: "auto" }); }
    else if (opened.current) stage.current?.querySelector<HTMLElement>(".dial__actions button")?.focus();
  }, [showing]);

  if (showing) {
    const trailerOpen = showing === "trailer" && trailer;
    const hosted = youtubeVideoId(trailerOpen ? trailer.src : playback?.src);
    return (
      <section ref={stage} tabIndex={-1} className="plus-screen" data-kind={trailerOpen ? "video" : item.format} aria-label={trailerOpen ? `Trailer for ${item.title}` : item.title}>
        <div className="plus-screen__bar"><p>{trailerOpen ? `Trailer: ${item.title}` : item.title}</p><button type="button" onClick={() => setShowing(null)}>Close {trailerOpen ? "trailer" : "player"}</button></div>
        {hosted ? <YoutubeFrame id={hosted} title={trailerOpen ? `Trailer: ${item.title}` : item.title} />
          : trailerOpen
          ? <NjcPlusMediaPlayer key="trailer" contentId={null} kind="video" src={trailer.src} poster={trailer.poster ?? art} captionsUrl={trailer.captionsUrl} title={`Trailer: ${item.title}`} autoPlay />
          : playback ? <NjcPlusMediaPlayer key="program" contentId={item.id} kind={item.format === "audio" ? "audio" : "video"} src={playback.src} poster={item.image ?? art} captionsUrl={playback.captionsUrl} title={item.title} initialPositionMs={restart ? 0 : resume} timelineSegments={playback.segments} platformIntro={playback.intro} previewDisclaimer={playback.notice} live={item.isLive} next={next} autoPlay onPosition={(ms, completed) => setPosition({ ms, completed })} /> : null}
      </section>
    );
  }
  return (
    <section ref={stage} className="dial is-title" aria-label={item.title}>
      <div className="dial__art"><Image src={art} alt={item.backdrop ? "" : item.imageAlt} fill sizes="(min-width: 60rem) 72vw, 100vw" priority data-on /></div>
      <div className="dial__copy">
        <PlusTitle item={item} as="h1" />
        <p className="dial__facts" data-live={item.isLive || undefined}>{plusFacts(item)}</p>
        {item.summary ? <p className="dial__summary">{item.summary}</p> : null}
        {notes.map((note) => <p key={note} className="dial__summary">{note}</p>)}
        <div className="dial__actions">
          {playback ? <button type="button" className="plus-button" onClick={() => { setRestart(false); setShowing("program"); }}>{item.isLive ? `${verb} live` : resume ? `Resume, ${plusDuration((item.durationMs ?? resume) - resume) ?? "a little"} left` : verb}</button> : null}
          {playback && resume && !item.isLive ? <button type="button" className="plus-button is-quiet" onClick={() => { setRestart(true); setShowing("program"); }}>Start over</button> : null}
          {!playback && readHref && !item.upcoming && item.format !== "interactive" ? <a className="plus-button" href={readHref}>Read</a> : null}
          {!playback && (!readHref || item.format === "interactive") && primary ? <Link className="plus-button" href={primary.href}>{primary.label}</Link> : null}
          {trailer ? <button type="button" className={item.upcoming ? "plus-button" : "plus-button is-quiet"} onClick={() => setShowing("trailer")}>{item.upcoming ? "Watch the trailer" : "Trailer"}</button> : null}
          <ListButton contentId={item.id} title={item.title} saved={saved} enabled={canSave} />
        </div>
      </div>
    </section>
  );
}
