"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MediaIcon, type MediaIconName } from "./icons.js";
import { mediaErrorMessage, playerCommandForKey, shouldRetryAutomatically, spokenMediaTime } from "./playback.js";
import type { MediaControlId, MediaSourceSession, MediaPlayerFeatureConfig, MediaPlayerLabels, MediaPlayerProps, PlayerProgressEvent } from "./types.js";
import { activeTimelineSegment, composePlaybackTimeline, formatMediaTime } from "./timeline.js";

const defaultLabels: MediaPlayerLabels = {
  back: "Back 10 seconds", forward: "Forward 10 seconds", play: "Play", pause: "Pause", mute: "Mute", unmute: "Unmute", speed: "Playback speed", captions: "Captions", chapters: "Chapters", pictureInPicture: "Picture in picture", fullscreen: "Fullscreen", loading: "Loading player", originalAudio: "Original audio", privatePreview: "Private preview", closeChapters: "Close chapters", playbackPosition: "Playback position", skipSegment: "Skip segment", transitionToProgram: "Brief transition to program", chapterFallback: "Chapter", volumeLevel: "Volume", theater: "Theater mode", exitTheater: "Exit theater mode", exitFullscreen: "Exit fullscreen", quality: "Quality", automaticQuality: "Auto", buffering: "Buffering", retry: "Try again", live: "Live", upNext: "Up next", playNext: "Play next", replay: "Watch again",
};

const defaultFeatures: MediaPlayerFeatureConfig = {
  platformIntro: true, skipSegments: true, scrubber: true, seekBackward: true, playPause: true, seekForward: true, time: true, volume: true, playbackSpeed: true, chapters: true, captions: true, pictureInPicture: true, fullscreen: true, previewNotice: true, audioBranding: true, progressPersistence: true, keyboardShortcuts: true, mediaSession: true, volumeSlider: true, autoHideControls: true,
};

const defaultControlOrder: MediaControlId[] = ["seek-backward", "play-pause", "seek-forward", "time", "volume", "speed", "chapters", "captions", "quality", "picture-in-picture", "theater", "fullscreen"];

export function MediaPlayer({ contentId, kind, src, title, poster, captionsUrl, captionTracks, initialPositionMs = 0, timelineSegments = [], platformIntro = null, previewNotice = null, branding, labels: suppliedLabels, features: suppliedFeatures, controlOrder = defaultControlOrder, playbackRates = [1, 1.25, 1.5, 1.75, 2], seekStepSeconds = 10, classNames = {}, slots = {}, controlsAriaLabel = "Media controls", ariaLabel, preload = "metadata", crossOrigin, persistIntervalMs = 10_000, dataAdapter, onProgress, onEvent, autoPlay = false, live = false, artist, artwork, attachSource, next = null, autoAdvance = false, theater = false, onTheaterChange, className = "", style }: MediaPlayerProps) {
  const features = { ...defaultFeatures, ...suppliedFeatures };
  const labels = { ...defaultLabels, ...suppliedLabels };
  const effectiveIntro = features.platformIntro ? platformIntro : null;
  const progressCallback = onProgress ?? dataAdapter?.saveProgress;
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement>(null);
  const progressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSeekMs = useRef<number | null>(null);
  const resumePlayback = useRef(autoPlay);
  const rootRef = useRef<HTMLElement>(null);
  const sessionRef = useRef<MediaSourceSession | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const [volume, setVolume] = useState(1);
  const [buffering, setBuffering] = useState(false);
  const [failure, setFailure] = useState<{ code?: number; message: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [idle, setIdle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualities, setQualities] = useState<Array<{ id: string; label: string }>>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const failureRef = useRef(false);
  const [qualityId, setQualityId] = useState<string | null>(null);
  const callbackRef = useRef({ contentId, progressCallback, onEvent });
  const [phase, setPhase] = useState<"intro" | "gap" | "program">(() => effectiveIntro && initialPositionMs === 0 ? "intro" : "program");
  const phaseRef = useRef(phase);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(initialPositionMs / 1_000);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(playbackRates[0] ?? 1);
  const [captions, setCaptions] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const tracks = captionTracks?.length ? captionTracks : captionsUrl ? [{ src: captionsUrl, srcLang: "en", label: "English" }] : [];
  const presentation = useMemo(() => composePlaybackTimeline({ contentSegments: timelineSegments, platformIntro: effectiveIntro }), [effectiveIntro, timelineSegments]);
  const chapters = useMemo(() => presentation.filter((segment) => segment.source === "content" && segment.segmentType === "chapter"), [presentation]);
  const offsetMs = effectiveIntro ? effectiveIntro.durationMs + effectiveIntro.blackGapMs : 0;
  const playbackTimeMs = phase === "intro" ? time * 1_000 : phase === "gap" ? effectiveIntro?.durationMs ?? 0 : offsetMs + time * 1_000;
  const activeSegment = activeTimelineSegment(presentation, playbackTimeMs);
  const mediaSrc = phase === "intro" && effectiveIntro ? effectiveIntro.src : src;
  const slotContext = { title, phase, playing };

  callbackRef.current = { contentId, progressCallback, onEvent };
  phaseRef.current = phase;
  failureRef.current = failure !== null;

  function emitProgress(reason: PlayerProgressEvent["reason"]) {
    const media = mediaRef.current;
    const callback = callbackRef.current.progressCallback;
    if (!features.progressPersistence || !media || phaseRef.current !== "program" || !callback || !Number.isFinite(media.duration)) return;
    void Promise.resolve(callback({ contentId: callbackRef.current.contentId, positionMs: Math.round(media.currentTime * 1_000), durationMs: Math.round(media.duration * 1_000), completed: media.currentTime / media.duration > 0.95, reason })).catch(() => undefined);
  }

  useEffect(() => () => {
    if (progressTimer.current) clearTimeout(progressTimer.current);
    if (gapTimer.current) clearTimeout(gapTimer.current);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (retryTimer.current) clearTimeout(retryTimer.current);
    emitProgress("unmount");
  }, []);

  function changePhase(next: "intro" | "gap" | "program") { phaseRef.current = next; setPhase(next); callbackRef.current.onEvent?.({ type: "phase_change", phase: next }); }
  /** Moves within a source that has already loaded. It will not announce its metadata again, so nothing else would act on the move. */
  function moveWithinLoaded(positionMs: number, autoplay: boolean) {
    const media = mediaRef.current;
    if (!media || media.readyState < 1) return false;
    media.currentTime = positionMs / 1_000; setTime(positionMs / 1_000);
    if (autoplay) void media.play().catch(() => setPlaying(false));
    return true;
  }
  function startProgram(positionMs = 0, autoplay = true) { if (gapTimer.current) clearTimeout(gapTimer.current); const attached = phaseRef.current !== "intro"; if (phaseRef.current !== "program") changePhase("program"); if (attached && moveWithinLoaded(positionMs, autoplay)) return; pendingSeekMs.current = positionMs; resumePlayback.current = autoplay; setReady(false); setTime(positionMs / 1_000); }
  function finishIntro() { if (!effectiveIntro || effectiveIntro.blackGapMs === 0) return startProgram(0, true); changePhase("gap"); setPlaying(false); gapTimer.current = setTimeout(() => startProgram(0, true), effectiveIntro.blackGapMs); }
  function scheduleProgress() { if (progressTimer.current || !features.progressPersistence || !progressCallback) return; progressTimer.current = setTimeout(() => { progressTimer.current = null; emitProgress("interval"); }, persistIntervalMs); }
  function togglePlay() { const media = mediaRef.current; if (!media) return; if (media.paused) { setFinished(false); void media.play().catch(() => setPlaying(false)); } else media.pause(); }
  function seek(delta: number) { const media = mediaRef.current; if (!media) return; media.currentTime = Math.max(0, Math.min(media.duration || 0, media.currentTime + delta)); }
  function seekPresentation(nextMs: number) { if (effectiveIntro && nextMs < effectiveIntro.durationMs) { if (gapTimer.current) clearTimeout(gapTimer.current); if (phaseRef.current === "intro" && moveWithinLoaded(nextMs, playing)) return; pendingSeekMs.current = nextMs; resumePlayback.current = playing; changePhase("intro"); setReady(false); return; } startProgram(Math.max(0, nextMs - offsetMs), playing); }
  function skipActiveSegment() { if (!activeSegment) return; if (activeSegment.source === "platform") startProgram(0, true); else { const media = mediaRef.current; if (media) media.currentTime = activeSegment.endMs / 1_000; setTime(activeSegment.endMs / 1_000); } callbackRef.current.onEvent?.({ type: "segment_skipped", segment: activeSegment }); }
  function selectChapter(segment: (typeof chapters)[number]) { startProgram(segment.startMs, playing); setChaptersOpen(false); callbackRef.current.onEvent?.({ type: "chapter_selected", segment }); }
  function selectSpeed() { const choices = playbackRates.length ? playbackRates : [1]; const next = choices[(choices.indexOf(speed) + 1) % choices.length] ?? choices[0] ?? 1; if (mediaRef.current) mediaRef.current.playbackRate = next; setSpeed(next); }
  function toggleCaptions() { const media = mediaRef.current; if (!media?.textTracks[0]) return; const next = !captions; for (const track of media.textTracks) track.mode = next && track === media.textTracks[0] ? "showing" : "hidden"; setCaptions(next); }
  async function fullscreen() { const media = mediaRef.current; if (!media) return; 
    if (document.fullscreenElement) return document.exitFullscreen();
    if (rootRef.current?.requestFullscreen) return rootRef.current.requestFullscreen();
    // iPhone only allows the video element itself to go fullscreen.
    (media as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  }
  async function pictureInPicture() { const video = mediaRef.current; if (!(video instanceof HTMLVideoElement) || !document.pictureInPictureEnabled) return; if (document.pictureInPictureElement) await document.exitPictureInPicture(); else await video.requestPictureInPicture(); }

  const isLive = live || duration === Infinity;

  function playNext() { callbackRef.current.onEvent?.({ type: "next_started" }); next?.onPlay(); }
  function toggleMute() { if (mediaRef.current) mediaRef.current.muted = !mediaRef.current.muted; }
  function changeVolume(value: number) { const media = mediaRef.current; if (!media) return; media.volume = Math.max(0, Math.min(1, value)); media.muted = media.volume === 0; }
  function changeSpeed(step: 1 | -1) { const index = playbackRates.indexOf(speed); const rate = playbackRates[Math.max(0, Math.min(playbackRates.length - 1, index + step))] ?? 1; if (mediaRef.current) mediaRef.current.playbackRate = rate; setSpeed(rate); }

  function reportFailure(code?: number) {
    callbackRef.current.onEvent?.({ type: "media_error", phase: phaseRef.current === "intro" ? "intro" : "program", code });
    // A broken platform intro must never block the program behind it.
    if (phaseRef.current === "intro") return startProgram(0, true);
    if (shouldRetryAutomatically(code, attempts.current)) {
      attempts.current += 1;
      setBuffering(true);
      retryTimer.current = setTimeout(() => retry(true), attempts.current * 1_500);
      return;
    }
    setBuffering(false); setPlaying(false);
    setFailure({ code, message: mediaErrorMessage(code, navigator.onLine) });
  }

  function retry(automatic = false) {
    const media = mediaRef.current;
    if (!media) return;
    if (!automatic) attempts.current = 0;
    pendingSeekMs.current = isLive ? null : time * 1_000;
    resumePlayback.current = true;
    setFailure(null); setReady(false);
    callbackRef.current.onEvent?.({ type: "retry", automatic });
    if (attachSource) setReloadKey((value) => value + 1); else media.load();
  }

  function wake() {
    setIdle(false);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (!features.autoHideControls || kind !== "video") return;
    idleTimer.current = setTimeout(() => {
      const root = rootRef.current;
      if (!mediaRef.current?.paused && !root?.querySelector(".harbor-media-controls :focus-visible")) setIdle(true);
    }, 2_800);
  }

  function handleKey(event: React.KeyboardEvent<HTMLElement>) {
    wake();
    if (!features.keyboardShortcuts) return;
    const target = event.target as HTMLElement;
    if (target instanceof HTMLSelectElement) return;
    const command = playerCommandForKey(event, target !== event.currentTarget && target !== mediaRef.current, seekStepSeconds);
    if (!command) return;
    event.preventDefault();
    if (command.type === "toggle-play") togglePlay();
    else if (command.type === "seek-by" && !isLive) seek(command.seconds);
    else if (command.type === "seek-to-fraction" && !isLive && mediaRef.current && duration) mediaRef.current.currentTime = duration * command.fraction;
    else if (command.type === "volume-by") changeVolume((mediaRef.current?.volume ?? 1) + command.delta);
    else if (command.type === "toggle-mute") toggleMute();
    else if (command.type === "toggle-captions") toggleCaptions();
    else if (command.type === "toggle-fullscreen" && kind === "video") void fullscreen();
    else if (command.type === "toggle-theater") onTheaterChange?.(!theater);
    else if (command.type === "speed-by") changeSpeed(command.step);
  }

  // A host streaming engine owns the element's source when one is supplied.
  useEffect(() => {
    const media = mediaRef.current;
    if (!attachSource || !media) return;
    let active = true;
    let session: MediaSourceSession | null = null;
    attachSource(media, mediaSrc).then((result) => {
      if (!active) return result?.destroy();
      if (!result) { media.src = mediaSrc; return; }
      session = result;
      sessionRef.current = result;
      const refresh = () => setQualities(result.qualities?.() ?? []);
      result.onQualitiesChange?.(refresh);
      result.onFatalError?.((code) => active && reportFailure(code));
      refresh();
    }).catch(() => active && reportFailure(4));
    return () => { active = false; session?.destroy(); sessionRef.current = null; setQualities([]); setQualityId(null); media.removeAttribute("src"); };
  }, [attachSource, mediaSrc, reloadKey]);

  useEffect(() => {
    const change = () => setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === rootRef.current));
    const online = () => { if (mediaRef.current && failureRef.current) retry(true); };
    document.addEventListener("fullscreenchange", change);
    window.addEventListener("online", online);
    return () => { document.removeEventListener("fullscreenchange", change); window.removeEventListener("online", online); };
  }, []);

  // Lock-screen, headset and system media controls.
  useEffect(() => {
    if (!features.mediaSession || !playing || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const art = artwork ?? poster;
    session.metadata = new MediaMetadata({ title, artist: artist ?? branding?.title ?? "", ...(art ? { artwork: [{ src: new URL(art, location.href).href }] } : {}) });
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ["play", () => void mediaRef.current?.play()],
      ["pause", () => mediaRef.current?.pause()],
      ["seekbackward", isLive ? null : (details) => seek(-(details.seekOffset ?? seekStepSeconds))],
      ["seekforward", isLive ? null : (details) => seek(details.seekOffset ?? seekStepSeconds)],
      ["seekto", isLive ? null : (details) => { if (mediaRef.current && details.seekTime != null) mediaRef.current.currentTime = details.seekTime; }],
      ["nexttrack", next ? playNext : null],
    ];
    for (const [action, handler] of actions) { try { session.setActionHandler(action, handler); } catch { /* unsupported action */ } }
    return () => { for (const [action] of actions) { try { session.setActionHandler(action, null); } catch { /* unsupported action */ } } };
  }, [features.mediaSession, playing, title, artist, artwork, poster, isLive, next?.title]);

  const mediaProps = {
    src: attachSource ? undefined : mediaSrc, preload, crossOrigin,
    onLoadedMetadata: (event: React.SyntheticEvent<HTMLVideoElement | HTMLAudioElement>) => { const media = event.currentTarget; if (phase !== "intro") setDuration(media.duration); const requested = pendingSeekMs.current ?? (phase === "program" ? initialPositionMs : 0); if (requested > 0 && requested / 1_000 < media.duration) media.currentTime = requested / 1_000; media.playbackRate = speed; pendingSeekMs.current = null; setReady(true); setFailure(null); if (resumePlayback.current) { resumePlayback.current = false; void media.play().catch(() => setPlaying(false)); } },
    onTimeUpdate: (event: React.SyntheticEvent<HTMLVideoElement | HTMLAudioElement>) => { setTime(event.currentTarget.currentTime); scheduleProgress(); },
    onPlay: () => { setPlaying(true); setFinished(false); callbackRef.current.onEvent?.({ type: "play" }); },
    onPlaying: () => { setBuffering(false); attempts.current = 0; },
    onWaiting: () => setBuffering(true),
    onCanPlay: () => setBuffering(false),
    onPause: () => { setPlaying(false); setBuffering(false); emitProgress("pause"); callbackRef.current.onEvent?.({ type: "pause" }); },
    onEnded: () => { if (phase === "intro") finishIntro(); else { setPlaying(false); emitProgress("ended"); callbackRef.current.onEvent?.({ type: "ended" }); if (next && autoAdvance) playNext(); else setFinished(true); } },
    onError: (event: React.SyntheticEvent<HTMLVideoElement | HTMLAudioElement>) => { reportFailure(event.currentTarget.error?.code); },
    onVolumeChange: (event: React.SyntheticEvent<HTMLVideoElement | HTMLAudioElement>) => { setMuted(event.currentTarget.muted || event.currentTarget.volume === 0); setVolume(event.currentTarget.volume); },
  };

  function customControl(id: MediaControlId, label: string, glyph: MediaIconName | (string & {}), onPress: () => void, active = false, primary = false, text = false) {
    const defaultControl = <Control label={label} glyph={glyph} onClick={onPress} active={active} primary={primary} text={text} />;
    return <span className={`harbor-media-control-slot harbor-media-control-slot--${id}`} key={id}>{slots.control?.({ id, label, active, onPress, defaultControl }) ?? defaultControl}</span>;
  }

  function renderControl(id: MediaControlId) {
    if (id === "seek-backward") return features.seekBackward ? customControl(id, labels.back.replace("10", String(seekStepSeconds)), "back", () => seek(-seekStepSeconds)) : null;
    if (id === "play-pause") return features.playPause ? customControl(id, playing ? labels.pause : labels.play, playing ? "pause" : "play", togglePlay, false, true) : null;
    if (id === "seek-forward") return features.seekForward ? customControl(id, labels.forward.replace("10", String(seekStepSeconds)), "forward", () => seek(seekStepSeconds)) : null;
    if (id === "time") return features.time ? isLive ? <span key={id} className="harbor-media-time harbor-media-time--live">{labels.live}</span> : <span key={id} className={`harbor-media-time ${classNames.time ?? ""}`.trim()}>{formatMediaTime(playbackTimeMs)} / {formatMediaTime(duration * 1_000 + offsetMs)}</span> : null;
    if (id === "volume") return features.volume ? <span key={id} className="harbor-media-volume">{customControl(id, muted ? labels.unmute : labels.mute, muted ? "muted" : "volume", toggleMute)}{features.volumeSlider ? <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label={labels.volumeLevel} aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)}%`} onChange={(event) => changeVolume(Number(event.target.value))} /> : null}</span> : null;
    if (id === "speed") return features.playbackSpeed ? customControl(id, `${labels.speed} ${speed} times`, `${speed}×`, selectSpeed, false, false, true) : null;
    if (id === "chapters") return features.chapters && chapters.length ? customControl(id, labels.chapters, "chapters", () => setChaptersOpen((value) => !value), chaptersOpen) : null;
    if (id === "captions") return features.captions && tracks.length ? customControl(id, labels.captions, "CC", toggleCaptions, captions, false, true) : null;
    if (id === "quality") return qualities.length > 1 ? <label key={id} className="harbor-media-quality"><span className="harbor-media-sr-only">{labels.quality}</span><select value={qualityId ?? ""} onChange={(event) => { const value = event.target.value || null; setQualityId(value); sessionRef.current?.selectQuality?.(value); callbackRef.current.onEvent?.({ type: "quality_selected", qualityId: value ?? "auto" }); }}><option value="">{labels.automaticQuality}</option>{qualities.map((quality) => <option key={quality.id} value={quality.id}>{quality.label}</option>)}</select></label> : null;
    if (id === "theater") return onTheaterChange && kind === "video" && !isFullscreen ? customControl(id, theater ? labels.exitTheater : labels.theater, "theater", () => onTheaterChange(!theater), theater) : null;
    if (id === "picture-in-picture") return features.pictureInPicture && kind === "video" ? customControl(id, labels.pictureInPicture, "pip", () => void pictureInPicture()) : null;
    if (id === "fullscreen") return features.fullscreen && kind === "video" ? customControl(id, isFullscreen ? labels.exitFullscreen : labels.fullscreen, isFullscreen ? "exitFullscreen" : "fullscreen", () => void fullscreen()) : null;
    return null;
  }

  return (
    <section ref={rootRef} tabIndex={-1} onKeyDown={handleKey} onPointerMove={wake} onPointerDown={wake} onFocus={wake} className={`harbor-media-player ${kind === "audio" ? "harbor-media-player--audio" : ""} ${idle && playing ? "is-idle" : ""} ${classNames.root ?? ""} ${className}`.trim()} aria-label={ariaLabel ?? `${title} ${kind} player`} style={style}>
      {kind === "video" ? <video className={classNames.media} ref={mediaRef as React.RefObject<HTMLVideoElement>} poster={poster ?? undefined} playsInline onClick={togglePlay} onDoubleClick={() => void fullscreen()} {...mediaProps}>{phase === "program" ? tracks.map((track) => <track key={`${track.srcLang}:${track.src}`} kind="captions" src={track.src} srcLang={track.srcLang} label={track.label} default={track.default} />) : null}</video> : <audio className={classNames.media} ref={mediaRef as React.RefObject<HTMLAudioElement>} {...mediaProps} />}
      {phase === "gap" ? <div className={`harbor-media-gap ${classNames.gap ?? ""}`.trim()} aria-label={labels.transitionToProgram} /> : null}
      {previewNotice && features.previewNotice ? slots.previewNotice?.({ ...slotContext, notice: previewNotice }) ?? <div className={`harbor-media-notice ${classNames.notice ?? ""}`.trim()}><strong>{previewNotice.title || labels.privatePreview}</strong><span>{previewNotice.body}</span></div> : null}
      {activeSegment && features.skipSegments ? slots.skipButton?.({ ...slotContext, segment: activeSegment, onSkip: skipActiveSegment }) ?? <button type="button" className={`harbor-media-skip ${classNames.skip ?? ""}`.trim()} onClick={skipActiveSegment}><MediaIcon name="skip" /> {activeSegment.viewerLabel || labels.skipSegment}</button> : null}
      {!ready && !failure && phase !== "gap" && (preload !== "none" || playing) ? slots.loading?.(slotContext) ?? <div className={`harbor-media-loading ${classNames.loading ?? ""}`.trim()}><span className="harbor-media-spinner" /> {labels.loading}</div> : null}
      {ready && buffering && !failure ? <div className="harbor-media-buffering" role="status"><span className="harbor-media-spinner" /><span className="harbor-media-sr-only">{labels.buffering}</span></div> : null}
      {failure ? <div className="harbor-media-failure" role="alert"><p>{failure.message}</p><button type="button" onClick={() => retry()}>{labels.retry}</button></div> : null}
      {finished && next && !failure ? <div className="harbor-media-next">{next.image ? <img src={next.image} alt="" /> : null}<div><p>{labels.upNext}</p><strong>{next.title}</strong><span><button type="button" onClick={playNext}>{labels.playNext}</button><button type="button" onClick={() => { if (mediaRef.current) mediaRef.current.currentTime = 0; togglePlay(); }}>{labels.replay}</button></span></div></div> : null}
      {kind === "audio" && features.audioBranding ? slots.audioIdentity?.({ ...slotContext, branding }) ?? <div className={`harbor-media-audio-identity ${classNames.audioIdentity ?? ""}`.trim()}>{branding?.mark}<span>{branding?.title}</span><strong>{title}</strong><small>{branding?.subtitle || labels.originalAudio}</small></div> : null}
      {chaptersOpen && features.chapters ? <div className={`harbor-media-chapters ${classNames.chapters ?? ""}`.trim()} role="dialog" aria-label={labels.chapters}><div><strong>{labels.chapters}</strong><button type="button" onClick={() => setChaptersOpen(false)} aria-label={labels.closeChapters}><MediaIcon name="close" /></button></div>{chapters.map((chapter) => <button type="button" key={chapter.id} onClick={() => selectChapter(chapter)}><span>{formatMediaTime(chapter.playbackStartMs)}</span>{chapter.viewerLabel || chapter.internalName || labels.chapterFallback}</button>)}</div> : null}
      <div className={`harbor-media-controls ${classNames.controls ?? ""}`.trim()} aria-label={controlsAriaLabel}>{slots.beforeControls}{features.scrubber && !isLive ? <label className={`harbor-media-scrubber ${classNames.scrubber ?? ""}`.trim()}><span className="harbor-media-sr-only">{labels.playbackPosition}</span><input type="range" min={0} max={Math.max(duration + offsetMs / 1_000, 1)} step={0.1} value={Math.min(playbackTimeMs / 1_000, duration + offsetMs / 1_000 || 0)} aria-valuetext={`${spokenMediaTime(playbackTimeMs / 1_000)} of ${spokenMediaTime(duration + offsetMs / 1_000)}`} style={{ "--harbor-media-played": `${duration ? Math.min(100, (playbackTimeMs / 10) / (duration + offsetMs / 1_000)) : 0}%` } as React.CSSProperties} onChange={(event) => seekPresentation(Number(event.target.value) * 1_000)} /></label> : null}<div className={classNames.controlRow}>{controlOrder.map(renderControl)}</div>{slots.afterControls}</div>
    </section>
  );
}

function Control({ label, glyph, onClick, primary = false, active = false, text = false }: { label: string; glyph: string; onClick: () => void; primary?: boolean; active?: boolean; text?: boolean }) {
  return <button type="button" className={`${primary ? "harbor-media-control--primary" : ""} ${active ? "is-active" : ""}`.trim()} onClick={onClick} aria-label={label} aria-pressed={active || undefined}><Glyph value={glyph} text={text} /></button>;
}

const iconNames = new Set<string>(["play", "pause", "back", "forward", "volume", "muted", "chapters", "pip", "theater", "fullscreen", "exitFullscreen", "skip", "close"]);

function Glyph({ value, text = false }: { value: string; text?: boolean }) {
  if (iconNames.has(value)) return <MediaIcon name={value as MediaIconName} />;
  return <span className={text ? "harbor-media-glyph harbor-media-glyph--text" : "harbor-media-glyph"} aria-hidden="true">{value}</span>;
}
