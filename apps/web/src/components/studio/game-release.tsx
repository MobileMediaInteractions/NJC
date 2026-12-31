"use client";

import { upload } from "@vercel/blob/client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { InteractiveId } from "@/lib/interactive/registry";
import { gameFile, isBuild } from "@/lib/interactive/release";

type Picked = { build: string; files: { file: File; pathname: string; type: string }[] };
const when = (at: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(at));
const said = async (answer: Response) => ((await answer.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "The site didn’t answer. Try again.";
/** Sends a finished game to private storage from the folder it was built in, then opens its free week. */
export function GameRelease({ game, name, until }: { game: InteractiveId; name: string; until: string }) {
  const [picked, setPicked] = useState<Picked | null>(null), [sent, setSent] = useState<number | null>(null), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [live, setLive] = useState<{ slug: string; freeUntil: string } | null>(null), box = useRef<HTMLInputElement>(null), busy = sent !== null;
  async function choose(list: FileList | null) {
    setPicked(null); setNote(null); const all = [...(list ?? [])].filter((file) => !file.name.startsWith(".")), current = all.find((file) => file.name === "current.json" && file.webkitRelativePath.split("/").length === 2);
    const build = current ? (JSON.parse(await current.text().catch(() => "null")) as { build?: unknown } | null)?.build : null; if (!isBuild(build)) return setNote({ text: `Choose the folder named ${game}. It has a file called current.json inside.`, bad: true });
    const inside = all.filter((file) => file.webkitRelativePath.split("/")[1] === build), files = inside.map((file) => ({ file, to: gameFile(game, build, file.webkitRelativePath.split("/").slice(2).join("/")) }));
    const odd = files.find((one) => !one.to); if (odd || !files.length) return setNote({ text: odd ? `${odd.file.name} can’t be part of a game. Build it again.` : "That folder has no game in it.", bad: true });
    setPicked({ build, files: files.map(({ file, to }) => ({ file, ...to! })) });
  }
  async function release() {
    if (!picked) return; setNote(null); setSent(0);
    try {
      const url = `/api/v1/studio/njc-plus/games`, there = await fetch(`${url}?game=${game}&build=${picked.build}`); if (!there.ok) throw new Error(await said(there)); const have = ((await there.json()) as { data: Record<string, number> }).data;
      const left = picked.files.filter((one) => have[one.pathname] !== one.file.size); let done = picked.files.length - left.length; setSent(done);
      const send = async () => { for (let one = left.shift(); one; one = left.shift()) { for (let turn = 0; ; turn += 1) try { await upload(one.pathname, one.file, { access: "private", handleUploadUrl: url, contentType: one.type }); break; } catch (error) { if (turn === 2) { left.length = 0; throw error; } await new Promise((next) => setTimeout(next, 1500 * (turn + 1))); } done += 1; setSent(done); } };
      await Promise.all([send(), send(), send(), send()]);
      const answer = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game, build: picked.build, files: Object.fromEntries(picked.files.map((one) => [one.pathname, one.file.size])) }) }); if (!answer.ok) throw new Error(await said(answer)); setLive(((await answer.json()) as { data: { slug: string; freeUntil: string } }).data);
    } catch (error) { setNote({ text: `${error instanceof Error ? error.message : "The upload stopped."} Nothing has been released. Files already sent are kept, so pressing the button again carries on.`, bad: true }); }
    finally { setSent(null); }
  }
  if (live) return <p className="desk-notice" role="status">{name} is live. It’s free until {when(live.freeUntil)}. <a href={`/games/store/${live.slug}`} target="_blank" rel="noreferrer">Open its store page</a></p>;
  const total = picked?.files.length ?? 0, size = picked ? Math.round(picked.files.reduce((sum, one) => sum + one.file.size, 0) / 1e6) : 0;
  return (
    <div style={{ display: "grid", gap: "1.25rem", justifyItems: "start", maxWidth: "42rem" }}>
      <p>Choose the finished game’s folder, then release it. The free week starts the moment it’s released and ends {when(until)}. After that it needs NJC+.</p>
      <input ref={(node) => { box.current = node; node?.setAttribute("webkitdirectory", ""); }} type="file" multiple hidden aria-label="Game folder" onChange={(event) => void choose(event.target.files)} />
      <Button type="button" variant="outline" disabled={busy} onClick={() => box.current?.click()}>{picked ? "Choose another folder" : "Choose the game folder"}</Button>
      {picked ? <p>{name}, build {picked.build}. {total} files, {size} MB.</p> : null}
      {picked ? <Button type="button" disabled={busy} onClick={() => void release()}>{busy ? "Releasing" : "Release and start the free week"}</Button> : null}
      {busy ? <div role="status" style={{ width: "100%" }}><progress value={sent ?? 0} max={total} style={{ width: "100%" }} /> <p>{sent} of {total} files sent. Keep this page open.</p></div> : null}
      {note ? <p className="desk-notice" data-tone={note.bad ? "error" : undefined} role="alert">{note.text}</p> : null}
    </div>
  );
}
