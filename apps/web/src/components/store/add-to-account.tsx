"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Standing } from "@/lib/store/window";

const wanted = (slug: string) => `njc-store-add:${slug}`;
/** The one button that matters. It always says what will happen next. */
export function AddToAccount({ slug, can, started }: { slug: string; can: Standing; started: boolean }) {
  const router = useRouter(), [added, setAdded] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), play = useRef<HTMLAnchorElement>(null), page = `/games/store/${slug}`;
  const add = useCallback(async () => {
    setBusy(true); setProblem(null);
    try { const answer = await fetch("/api/v1/games/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) }); if (!answer.ok) throw new Error(((await answer.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? ""); setAdded(true); router.refresh(); }
    catch (error) { setProblem((error instanceof Error && !/fetch/i.test(error.message) && error.message) || "That didn’t go through. Check your connection and try again."); }
    finally { setBusy(false); }
  }, [slug, router]);
  /* somebody who had to sign in first has already pressed the button once */
  useEffect(() => { if (can !== "add") return; let asked = false; try { asked = sessionStorage.getItem(wanted(slug)) === "1"; } catch { /* private browsing */ } if (!asked) return; /* forgotten only once it is really sent, so a page that starts twice cannot lose it */ const timer = setTimeout(() => { try { sessionStorage.removeItem(wanted(slug)); } catch { /* nothing kept */ } void add(); }, 0); return () => clearTimeout(timer); }, [can, slug, add]);
  useEffect(() => { if (added) play.current?.focus(); }, [added]);
  const remember = () => { try { sessionStorage.setItem(wanted(slug), "1"); } catch { /* the button is still there afterwards */ } };
  return (
    <div className="add">
      {added || can === "play" ? <Link ref={play} className="add__main" href={`${page}/play`}>{started ? "Continue" : "Play now"}</Link>
        : can === "add" ? <button type="button" className="add__main" disabled={busy} onClick={() => void add()}>{busy ? "Adding" : "Add to account"}</button>
        : can === "sign-in" ? <Link className="add__main" href={`/sign-in?redirect_url=${encodeURIComponent(page)}`} onClick={remember}>Add to account</Link>
        : can === "members" ? <Link className="add__main" href="/plus">Play with NJC+</Link> : null}
      <p className="add__said" role="status">{problem ?? (added ? "It’s in your account." : can === "sign-in" ? "You’ll sign in or make a free NJC account first." : null)}</p>
    </div>
  );
}
