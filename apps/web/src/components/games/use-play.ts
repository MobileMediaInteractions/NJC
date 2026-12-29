"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { inkSet, type InkSetId } from "@/games/inks";
import type { GameId } from "@/games/registry";
import type { GameScore } from "@/games/score";
import { count } from "@/components/games/measure";

export type Progress = Record<string, unknown>;
export type Verdict = { statement: boolean; evidence: boolean; extra: boolean; left: number };
export type Finished = { score: GameScore; answer: Record<string, unknown> | null; earned: Array<{ event: string; xp: number; picas: number }>; streak: { current: number; best: number } | null };
type PlayState = { status: "playing" | "solved" | "missed"; hints: number; attempts: number; progress: Progress; score: GameScore | null };
type Reply = { play: PlayState; verdict?: Verdict; hint?: Record<string, unknown>; finish?: Finished };
export type Play = {
  ready: boolean; progress: Progress; finished: Finished | null; hints: number; attempts: number; notice: string; busy: boolean; signedIn: boolean; fresh: boolean; inkSet: InkSetId;
  save: (progress: Progress) => void;
  hint: (moves?: unknown) => Promise<Record<string, unknown> | null>;
  finish: (body: Record<string, unknown>) => Promise<Reply | null>;
  giveUp: (body: Record<string, unknown>) => Promise<Reply | null>;
};
const read = (key: string): Progress | null => { try { const value = JSON.parse(localStorage.getItem(key) ?? "null"); return value && typeof value === "object" ? value : null; } catch { return null; } };
const write = (key: string, value: Progress) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private windows may refuse. The server copy still works. */ } };
const steps = (progress: Progress | null) => (Array.isArray(progress?.moves) ? progress.moves.length : progress ? 1 : 0);

/** Keeps a play on this device and on the server. A lost connection never loses a move. */
export function usePlay(game: GameId, edition: string, revision: number, invited: boolean): Play {
  const url = `/api/v1/games/${game}/${edition}`, key = `njc-games:${game}:${edition}:${revision}`;
  const [state, setState] = useState<{ ready: boolean; progress: Progress; finished: Finished | null; hints: number; attempts: number; signedIn: boolean; fresh: boolean; inkSet: InkSetId }>({ ready: false, progress: {}, finished: null, hints: 0, attempts: 0, signedIn: false, fresh: false, inkSet: "press" });
  const [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const started = useRef(false), timer = useRef<number | null>(null), waiting = useRef<Record<string, unknown> | null>(null);

  const send = useCallback(async (body: Record<string, unknown>): Promise<Reply> => {
    const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(json?.error?.message ?? "The game couldn’t reach the Courier."), { code: json?.error?.code ?? "offline" });
    return json.data as Reply;
  }, [url]);
  const settle = useCallback((reply: Reply, fresh: boolean) => { if (reply.finish) { setState((now) => ({ ...now, finished: reply.finish!, hints: reply.play.hints, attempts: reply.play.attempts, fresh })); if (fresh) { count(game, "finish"); if (invited) count(game, "challenge_finish"); } } else setState((now) => ({ ...now, hints: reply.play.hints, attempts: reply.play.attempts })); }, [game, invited]);

  useEffect(() => {
    let live = true; const local = read(key);
    count(game, "open"); if (invited) count(game, "challenge_open");
    fetch(url).then((response) => (response.ok ? response.json() : null)).catch(() => null).then((json) => {
      if (!live) return;
      const data = json?.data as Reply | null, remote = data?.play.progress ?? null;
      started.current = Boolean(data) || steps(local) > 0;
      setState({ ready: true, progress: (steps(remote) > steps(local) ? remote : local) ?? {}, finished: data?.finish ?? null, hints: data?.play.hints ?? 0, attempts: data?.play.attempts ?? 0, signedIn: Boolean(json?.meta?.signedIn), fresh: false, inkSet: inkSet(json?.meta?.inkSet) });
      if (!json) setNotice("You’re offline. Keep playing: your moves are saved on this device.");
    });
    return () => { live = false; };
  }, [game, invited, key, url]);
  useEffect(() => {
    const retry = () => { const body = waiting.current; if (!body) return; waiting.current = null; send(body).then((reply) => { setNotice(""); settle(reply, true); }).catch(() => { waiting.current = body; }); };
    window.addEventListener("online", retry);
    return () => { window.removeEventListener("online", retry); if (timer.current) window.clearTimeout(timer.current); };
  }, [send, settle]);

  const save = useCallback((progress: Progress) => {
    write(key, progress);
    if (!started.current) { started.current = true; count(game, "first_action"); if (invited) count(game, "challenge_start"); }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { send({ action: "save", progress }).then(() => setNotice("")).catch((error) => { if (error.code !== "offline") setNotice(error.message); }); }, 900);
  }, [game, invited, key, send]);
  const ask = useCallback(async (body: Record<string, unknown>, keep: boolean): Promise<Reply | null> => {
    setBusy(true); if (timer.current) window.clearTimeout(timer.current);
    try { const reply = await send(body); setNotice(""); settle(reply, true); return reply; }
    catch (error) {
      const offline = !(error instanceof Error && "code" in error) || (error as unknown as { code: string }).code === "offline";
      if (offline && keep) { waiting.current = body; setNotice("Finished. Your result will be recorded when you’re back online."); } else setNotice(offline ? "That needs a connection. Your place is saved." : (error as Error).message);
      return null;
    } finally { setBusy(false); }
  }, [send, settle]);
  const hint = useCallback(async (moves?: unknown) => (await ask({ action: "hint", moves }, false))?.hint ?? null, [ask]);
  const finish = useCallback((body: Record<string, unknown>) => ask({ action: "finish", ...body }, true), [ask]);
  const giveUp = useCallback((body: Record<string, unknown>) => ask({ action: "reveal", ...body }, false), [ask]);
  return { ...state, notice, busy, save, hint, finish, giveUp };
}
