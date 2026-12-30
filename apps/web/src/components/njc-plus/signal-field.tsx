"use client";

import { useEffect, useRef, useState } from "react";
import { createAnalyser, settle, signalBands, signalSize } from "@/lib/signal";

type Reader = { sampleRate: number; read: (into: Float32Array) => boolean };
type Graph = { context: AudioContext; analyser: AnalyserNode };
/** An element can be connected once in its life, so the connection is kept with it. */
const graphs = new WeakMap<HTMLMediaElement, Graph>();
const settingKey = "njc-plus-signal";
const decodeLimit = 12 * 1024 * 1024;

/** Only sources known to allow it. Connecting any other would silence it. */
export function canReadSound(src: string) {
  if (/\.m3u8(?:$|[?#])/i.test(src)) return false;
  try {
    const url = new URL(src, "https://same.invalid");
    return url.hostname === "same.invalid" || (typeof window !== "undefined" && url.origin === window.location.origin) || url.hostname === "cdn.thejerseycourier.com" || url.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch { return false; }
}

/** iPhones and iPads stop connected sound when the screen locks. There the file is read separately and playback is left alone. */
function mustLeavePlaybackAlone() {
  return /iP(?:hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

async function connect(media: HTMLMediaElement): Promise<Reader | null> {
  let graph = graphs.get(media);
  if (!graph) {
    const context = new AudioContext();
    // Connected only once the context is running: a paused one would mute the programme.
    await Promise.race([context.resume(), new Promise((resolve) => setTimeout(resolve, 1_500))]);
    if (context.state !== "running") { void context.close(); return null; }
    const analyser = context.createAnalyser();
    analyser.fftSize = signalSize;
    context.createMediaElementSource(media).connect(analyser);
    analyser.connect(context.destination);
    graph = { context, analyser };
    graphs.set(media, graph);
  } else if (graph.context.state !== "running") await graph.context.resume();
  const { analyser, context } = graph;
  return { sampleRate: context.sampleRate, read: (into) => { analyser.getFloatTimeDomainData(into as Float32Array<ArrayBuffer>); return true; } };
}

async function decode(media: HTMLMediaElement, src: string, signal: AbortSignal): Promise<Reader | null> {
  const size = Number((await fetch(src, { method: "HEAD", signal })).headers.get("content-length"));
  if (!size || size > decodeLimit) return null;
  const file = await (await fetch(src, { signal })).arrayBuffer();
  const sound = await new OfflineAudioContext(1, 1, 22_050).decodeAudioData(file);
  if (signal.aborted) return null;
  const samples = sound.getChannelData(0);
  return { sampleRate: sound.sampleRate, read: (into) => {
    const from = Math.max(0, Math.floor(media.currentTime * sound.sampleRate) - into.length / 2);
    into.fill(0); into.set(samples.subarray(from, from + into.length));
    return true;
  } };
}

/**
 * What NJC+ looks like while you listen. Each ridge is one moment of the sound,
 * low notes at the needle and high notes away from it. New moments rise at the
 * front and travel back, so the last few seconds are always in view.
 */
export function SignalField({ src }: { src: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(true);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      let stored: string | null = null;
      try { stored = localStorage.getItem(settingKey); } catch { /* Storage can be blocked. */ }
      setMoving(stored ? stored === "on" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const surface = canvas.current, media = surface?.closest(".harbor-media-player")?.querySelector("audio"), brush = surface?.getContext("2d");
    if (!surface || !media || !brush) return;
    const stop = new AbortController();
    const samples = new Float32Array(signalSize), level = new Float32Array(signalBands);
    let reader: Reader | null = null, measure: ReturnType<typeof createAnalyser> | null = null, asked = false, closed = false;
    let frame = 0, last = 0, since = 0, width = 0, height = 0, slow = 0, rows = 44;
    let ridges: Float32Array[] = Array.from({ length: rows }, () => new Float32Array(signalBands));

    const start = async () => {
      if (asked || !moving || !canReadSound(src)) return;
      asked = true;
      try { reader = mustLeavePlaybackAlone() ? await decode(media, src, stop.signal) : await connect(media); }
      catch { reader = null; }
      if (closed) return;
      if (reader) { measure = createAnalyser(reader.sampleRate); setReading(true); }
      else asked = false;
    };

    const size = () => {
      const box = surface.getBoundingClientRect(), scale = Math.min(window.devicePixelRatio || 1, 1.5);
      width = box.width; height = box.height;
      surface.width = Math.max(1, Math.round(width * scale)); surface.height = Math.max(1, Math.round(height * scale));
      brush.setTransform(scale, 0, 0, scale, 0, 0);
      draw(0);
    };

    function draw(travel: number) {
      if (!brush || !width) return;
      brush.clearRect(0, 0, width, height);
      // Low notes gather at the needle and high notes run off both ways. On wide screens it stands clear of the title.
      const middle = width * (width > 720 ? 0.64 : 0.5), horizon = height * 0.2, ground = height * 0.78, rise = height * 0.36;
      let crest = ground;
      brush.lineJoin = "round";
      for (let row = rows - 1; row >= 0; row -= 1) {
        const depth = (row + travel) / rows, near = 1 / (1 + depth * 3.4), y = horizon + (ground - horizon) * ((near - 1 / 4.4) / (1 - 1 / 4.4));
        const reach = width * 0.92 * near, ridge = ridges[row]!;
        const outline = new Path2D();
        let fromX = 0, fromY = 0;
        for (let step = -(signalBands - 1); step <= signalBands - 1; step += 1) {
          const band = Math.abs(step), edge = 1 - (band / signalBands) ** 3;
          const x = middle + (step / signalBands) * reach;
          const lift = ridge[band]! ** 1.7 * rise * near * edge;
          if (step === -(signalBands - 1)) outline.moveTo(x, y - lift);
          else outline.quadraticCurveTo(fromX, fromY, (fromX + x) / 2, (fromY + y - lift) / 2);
          fromX = x; fromY = y - lift;
          if (row === 0 && band === 0) crest = y - lift;
        }
        outline.lineTo(fromX, fromY);
        // Each ridge first clears what stands behind it, which is what makes the field look solid.
        const line = new Path2D(outline), body = new Path2D(outline);
        body.lineTo(middle + reach, y + 2); body.lineTo(middle - reach, y + 2); body.closePath();
        brush.globalCompositeOperation = "destination-out"; brush.fillStyle = "#000"; brush.fill(body);
        brush.globalCompositeOperation = "source-over";
        const strength = Math.min(1, near * 1.15) * (1 - depth * 0.55);
        brush.lineWidth = row === 0 ? 2.25 : 0.6 + near;
        brush.strokeStyle = row === 0 ? "#b9ff4a" : `rgba(${Math.round(99 + 86 * near * near)}, ${Math.round(230 + 25 * near)}, ${Math.round(255 - 181 * near * near)}, ${strength * 0.75})`;
        brush.stroke(line);
      }
      brush.fillStyle = "#b9ff4a";
      brush.fillRect(middle - 1, crest, 2, ground - crest + 10);
    }

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const seconds = Math.min(0.05, (now - last) / 1_000 || 0.016);
      last = now;
      // A device that cannot keep up gets fewer ridges instead of a stutter.
      slow = seconds > 0.03 ? slow + 1 : Math.max(0, slow - 0.2);
      if (slow > 40 && rows > 20) { rows -= 8; ridges = ridges.slice(0, rows); slow = 0; }
      const heard = !media.paused && reader?.read(samples) && measure ? measure(samples) : null;
      let quiet = true;
      for (let band = 0; band < signalBands; band += 1) { level[band] = settle(level[band]!, heard?.[band] ?? 0, seconds); if (level[band]! > 0.004) quiet = false; }
      if (!media.paused && reader) {
        since += seconds;
        if (since >= 0.05) { since %= 0.05; const recycled = ridges.pop()!; ridges.unshift(recycled); }
      }
      ridges[0]!.set(level);
      draw(since / 0.05);
      if (media.paused && quiet) { cancelAnimationFrame(frame); frame = 0; }
    };
    const run = () => { void start(); if (moving && !frame && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const visible = () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else if (!media.paused) run(); };
    const resize = new ResizeObserver(size);
    resize.observe(surface);
    media.addEventListener("play", run); media.addEventListener("playing", run);
    document.addEventListener("visibilitychange", visible);
    if (!media.paused) run();
    return () => {
      closed = true; stop.abort(); cancelAnimationFrame(frame); resize.disconnect();
      media.removeEventListener("play", run); media.removeEventListener("playing", run);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [moving, src]);

  return (
    <>
      <canvas ref={canvas} className="signal-field" data-reading={reading || undefined} aria-hidden="true" />
      <button type="button" className="signal-field__switch" aria-pressed={moving} onClick={() => { const next = !moving; setMoving(next); try { localStorage.setItem(settingKey, next ? "on" : "off"); } catch { /* Storage can be blocked. */ } }}>Moving picture {moving ? "on" : "off"}</button>
    </>
  );
}
