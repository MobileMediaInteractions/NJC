"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Hand } from "@/components/store/hand";
import { timeLeft } from "@/lib/store/window";

const names = [["days", "day"], ["hours", "hour"], ["minutes", "minute"], ["seconds", "second"]] as const;
/** Counts to a moment by the site's clock, not the visitor's, and asks the page again when it arrives. */
export function Countdown({ to, now, label, words }: { to: number; now: number; label: string; /** The same thing as a date, which is what gets read aloud. */ words: string }) {
  const [at, setAt] = useState(now), router = useRouter(), asked = useRef(false);
  useEffect(() => { const off = now - Date.now(); const tick = () => setAt(Date.now() + off); tick(); const timer = setInterval(tick, 250); return () => clearInterval(timer); }, [now]);
  const left = timeLeft(to, at); useEffect(() => { if (left.over && !asked.current) { asked.current = true; const timer = setTimeout(() => router.refresh(), 1200); return () => clearTimeout(timer); } }, [left.over, router]);
  return (
    <div className="count"><p>{label}</p><span className="sr-only">{words}</span>
      <div className="count__row" aria-hidden="true">{names.map(([name, single]) => <div key={name} data-part={name}><span className="count__digits">{String(left[name]).padStart(2, "0").split("").map((digit, i) => <Hand key={i} text={digit} cell={0.62} />)}</span><span>{left[name] === 1 ? single : name}</span></div>)}</div>
    </div>
  );
}
