"use client";

import { useEffect, useRef, useState } from "react";

const restMs = 1_000, longestMs = 20_000;

/**
 * A silent preview that plays inside a title's own box. It waits until someone
 * has rested on the nearest [data-preview] for a second, cuts in quickly, and
 * goes away when they leave, press Escape or it ends. Nothing is downloaded
 * before that. Touch screens, reduced motion and data saving keep the picture.
 */
export function HoverPreview({ src }: { src: string }) {
  const place = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const zone = place.current?.closest<HTMLElement>("[data-preview]");
    if (!zone) return;
    let timer = 0;
    const stop = () => { window.clearTimeout(timer); setActive(false); setRunning(false); };
    const rest = () => {
      const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (saving || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { setActive(true); timer = window.setTimeout(stop, longestMs); }, restMs);
    };
    const left = (event: FocusEvent) => { if (!zone.contains(event.relatedTarget as Node | null)) stop(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") stop(); };
    const hidden = () => { if (document.hidden) stop(); };
    zone.addEventListener("pointerenter", rest);
    zone.addEventListener("pointerleave", stop);
    zone.addEventListener("focusin", rest);
    zone.addEventListener("focusout", left);
    document.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hidden);
    if (zone.matches(":hover")) rest();
    return () => {
      window.clearTimeout(timer);
      zone.removeEventListener("pointerenter", rest);
      zone.removeEventListener("pointerleave", stop);
      zone.removeEventListener("focusin", rest);
      zone.removeEventListener("focusout", left);
      document.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  return (
    <span ref={place} className="hover-preview" data-on={running || undefined} aria-hidden="true">
      {active ? <video src={src} muted playsInline autoPlay disablePictureInPicture tabIndex={-1} onPlaying={() => setRunning(true)} onEnded={() => setRunning(false)} onError={() => setActive(false)} /> : null}
    </span>
  );
}
