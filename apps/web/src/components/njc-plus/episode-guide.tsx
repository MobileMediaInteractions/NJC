"use client";

import Link from "next/link";
import { useState } from "react";
import { ProgressLine, remaining } from "@/components/njc-plus/bands";
import Image from "@/components/njc-plus/plus-image";
import { plusDuration, plusHref, type PlusItem, type PlusProgress } from "@/lib/njc-plus-item";

export function EpisodeGuide({ episodes, progress, studioPreview, audio }: { episodes: PlusItem[]; progress: Record<string, PlusProgress>; studioPreview: boolean; audio: boolean }) {
  const seasons = [...new Set(episodes.map((episode) => episode.season ?? 0))].toSorted((left, right) => left - right);
  const upNext = episodes.find((episode) => !progress[episode.id]?.completed);
  const [season, setSeason] = useState(upNext?.season ?? seasons[0] ?? 0);
  const shown = seasons.length > 1 ? episodes.filter((episode) => (episode.season ?? 0) === season) : episodes;
  return (
    <section className="band">
      <header>
        <h2>Episodes</h2>
        {seasons.length > 1 ? <label className="season"><span className="sr-only">Season</span><select value={season} onChange={(event) => setSeason(Number(event.target.value))}>{seasons.map((value) => <option key={value} value={value}>{value ? `Season ${value}` : "Specials"}</option>)}</select></label> : null}
      </header>
      <ol className="episodes" data-audio={audio || undefined}>{shown.map((episode) => (
        <li key={episode.id} aria-current={episode.id === upNext?.id ? "true" : undefined}>
          <span className="episodes__number">{episode.episode ?? ""}</span>
          {audio ? null : <div className="episodes__art">{episode.image ? <Image src={episode.image} alt="" fill sizes="16rem" /> : null}<ProgressLine progress={progress[episode.id]} /></div>}
          <div><h3><Link href={plusHref(`/plus/${episode.slug}`, studioPreview)}>{episode.title}</Link></h3>{episode.summary ? <p>{episode.summary}</p> : null}</div>
          <span>{remaining(progress[episode.id]) ?? plusDuration(episode.durationMs)}</span>
        </li>
      ))}</ol>
    </section>
  );
}
