"use client";

import { useEffect, useState } from "react";

/** A page shown at its true width and scaled to fit, so layout breaks where it would for a reader. */
export function PreviewFrame({ title, src, width }: { title: string; src: string; width: "desktop" | "phone" }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 900, height: 700 });
  useEffect(() => {
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  const target = width === "desktop" ? 1360 : 390;
  const scale = Math.min(1, size.width / target);
  return <div ref={setBox} className="composer__frame"><iframe title={title} src={src} style={{ width: target, height: size.height / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (size.width - target * scale) / 2) }} /></div>;
}
