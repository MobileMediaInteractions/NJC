"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { formatMediaTime, MediaPlayer, type PlayerProgressEvent } from "@harborline/media-player";
import { isResumable, MEDIA_PROGRESS_EVENT, readMediaProgress, writeMediaProgress } from "@/lib/media-progress";
import { attachStreamingSource, isHlsSource } from "@/lib/streaming-source";

export type SiteMedia = {
  id: string;
  kind: "video" | "audio";
  src: string;
  title: string;
  href: string;
  poster?: string | null;
  captionsUrl?: string | null;
  live?: boolean;
};

type PlayerState = {
  current: SiteMedia | null;
  theater: boolean;
  play: (item: SiteMedia, next?: SiteMedia | null) => void;
  registerStage: (id: string, element: HTMLElement | null) => void;
};

const PlayerContext = createContext<PlayerState | null>(null);

export function useSitePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("useSitePlayer must be used inside SitePlayerProvider");
  return value;
}

/**
 * One player for the whole site. It sits over the stage on the page that owns
 * the media, and docks when the reader scrolls past or navigates away, so
 * playback never restarts and two things never play at once.
 */
export function SitePlayerProvider({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<SiteMedia | null>(null);
  const [next, setNext] = useState<SiteMedia | null>(null);
  const [startMs, setStartMs] = useState(0);
  const [stages, setStages] = useState<ReadonlyMap<string, HTMLElement>>(() => new Map());
  const [stageVisible, setStageVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [theater, setTheater] = useState(false);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  const activeStage = (current && stages.get(current.id)) || null;
  const docked = !activeStage || (!stageVisible && playing);

  const play = useCallback((item: SiteMedia, following: SiteMedia | null = null) => {
    let resume = 0;
    try {
      const saved = readMediaProgress(window.localStorage).find((entry) => entry.id === item.id);
      if (saved && isResumable(saved) && !item.live) resume = saved.positionMs;
    } catch { /* storage unavailable */ }
    setStartMs(resume);
    setStageVisible(true);
    setNext(following);
    setCurrent(item);
    requestAnimationFrame(() => dockRef.current?.querySelector<HTMLElement>(".harbor-media-player")?.focus({ preventScroll: true }));
  }, []);

  const registerStage = useCallback((id: string, element: HTMLElement | null) => {
    setStages((previous) => {
      const following = new Map(previous);
      if (element) following.set(id, element); else following.delete(id);
      return following;
    });
  }, []);

  useEffect(() => {
    if (!activeStage || !rootRef.current) return;
    const root = rootRef.current;
    const measure = () => {
      const target = activeStage.getBoundingClientRect();
      const origin = root.getBoundingClientRect();
      setBox({ top: target.top - origin.top, left: target.left - origin.left, width: target.width, height: target.height });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(activeStage);
    resize.observe(root);
    const visibility = new IntersectionObserver(([entry]) => setStageVisible(Boolean(entry?.isIntersecting)), { threshold: 0 });
    visibility.observe(activeStage);
    return () => { resize.disconnect(); visibility.disconnect(); };
  }, [activeStage]);

  function saveProgress(event: PlayerProgressEvent) {
    if (!current || current.live) return;
    try {
      writeMediaProgress(window.localStorage, { id: current.id, kind: current.kind, title: current.title, href: current.href, poster: current.poster ?? null, positionMs: event.positionMs, durationMs: event.durationMs, updatedAt: Date.now() });
      window.dispatchEvent(new Event(MEDIA_PROGRESS_EVENT));
    } catch { /* storage unavailable */ }
  }

  const value = useMemo(() => ({ current, theater, play, registerStage }), [current, theater, play, registerStage]);

  return (
    <PlayerContext.Provider value={value}>
      <div ref={rootRef} className="site-player-root">
        {children}
        {current ? (
          <div
            ref={dockRef}
            className={`site-player site-player--${current.kind} ${docked ? "is-docked" : "is-staged"}`}
            style={!docked && box ? { top: box.top, left: box.left, width: box.width, height: box.height } : undefined}
            role="region"
            aria-label={`Now playing: ${current.title}`}
          >
            <MediaPlayer
              key={current.id}
              contentId={current.id}
              kind={current.kind}
              src={current.src}
              title={current.title}
              poster={current.poster}
              captionsUrl={current.captionsUrl}
              live={current.live}
              initialPositionMs={startMs}
              autoPlay
              artist="The New Jersey Courier"
              artwork={current.poster}
              attachSource={isHlsSource(current.src) ? attachStreamingSource : undefined}
              onProgress={saveProgress}
              theater={theater}
              onTheaterChange={docked ? undefined : setTheater}
              next={next ? { title: next.title, image: next.poster, onPlay: () => play(next) } : null}
              features={{ audioBranding: false, ...(docked && current.kind === "video" ? { volumeSlider: false, playbackSpeed: false } : {}) }}
              playbackRates={[1, 1.25, 1.5, 1.75, 2, 0.75]}
              onEvent={(event) => { if (event.type === "play") setPlaying(true); if (event.type === "pause" || event.type === "ended") setPlaying(false); }}
            />
            {docked || current.kind === "audio" ? (
              <div className="site-player__bar">
                <Link href={current.href}>{current.title}</Link>
                <button type="button" onClick={() => { setCurrent(null); setPlaying(false); setTheater(false); }} aria-label="Stop and close player"><X aria-hidden="true" /></button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </PlayerContext.Provider>
  );
}

export function MediaStage({ item, next, children, priority = false }: { item: SiteMedia; next?: SiteMedia | null; children?: React.ReactNode; priority?: boolean }) {
  const { current, theater, play, registerStage } = useSitePlayer();
  const ref = useRef<HTMLDivElement>(null);
  const [resume, setResume] = useState<string | null>(null);
  const active = current?.id === item.id;

  useEffect(() => {
    registerStage(item.id, ref.current);
    return () => registerStage(item.id, null);
  }, [item.id, registerStage]);

  useEffect(() => {
    const read = () => {
      try {
        const saved = readMediaProgress(window.localStorage).find((entry) => entry.id === item.id);
        setResume(saved && isResumable(saved) && !item.live ? formatMediaTime(saved.positionMs) : null);
      } catch { setResume(null); }
    };
    read();
    window.addEventListener(MEDIA_PROGRESS_EVENT, read);
    return () => window.removeEventListener(MEDIA_PROGRESS_EVENT, read);
  }, [item.id, item.live]);

  const verb = item.live ? "Watch live" : resume ? `Resume at ${resume}` : item.kind === "audio" ? "Listen" : "Watch";
  return (
    <div ref={ref} className={`media-stage media-stage--${item.kind}${active && theater && item.kind === "video" ? " is-theater" : ""}${active ? " is-active" : ""}`}>
      {!active ? (
        <>
          {item.poster && item.kind === "video" ? <Image src={item.poster} alt="" fill sizes="(max-width: 1200px) 100vw, 1200px" priority={priority} /> : null}
          <button type="button" className="media-stage__play" onClick={() => play(item, next)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12-7.500z" fill="currentColor" /></svg>
            <span>{verb}<span className="sr-only">: {item.title}</span></span>
          </button>
          {children}
        </>
      ) : null}
    </div>
  );
}

export function ContinuePlaying({ kind, heading }: { kind: "video" | "audio"; heading: string }) {
  const [entries, setEntries] = useState<ReturnType<typeof readMediaProgress>>([]);
  useEffect(() => {
    const read = () => { try { setEntries(readMediaProgress(window.localStorage).filter((entry) => entry.kind === kind && isResumable(entry)).slice(0, 4)); } catch { setEntries([]); } };
    read();
    window.addEventListener(MEDIA_PROGRESS_EVENT, read);
    return () => window.removeEventListener(MEDIA_PROGRESS_EVENT, read);
  }, [kind]);
  if (!entries.length) return null;
  return (
    <section className="v3-continue" aria-labelledby={`continue-${kind}`}>
      <h2 id={`continue-${kind}`}>{heading}</h2>
      <ul>{entries.map((entry) => (
        <li key={entry.id}>
          <Link href={entry.href}>{entry.title}</Link>
          <span>{formatMediaTime(entry.durationMs - entry.positionMs)} left</span>
          <i aria-hidden="true" style={{ width: `${(entry.positionMs / entry.durationMs) * 100}%` }} />
        </li>
      ))}</ul>
    </section>
  );
}
