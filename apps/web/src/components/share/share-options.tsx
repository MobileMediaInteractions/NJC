"use client";

import { useEffect, useRef, useState } from "react";
import { shareTargets, shareText, type ShareContent } from "@/lib/share/targets";

type Picture = { url: string; name: string; alt: string; width: number; height: number };
type Loaded = { url: string; file: File | null; failed: boolean };
export type ShareEvent = "handoff" | "copy" | "save";

export async function copyText(value: string) {
  if (navigator.clipboard?.writeText) { try { await navigator.clipboard.writeText(value); return; } catch { /* Some browsers refuse here but allow the older way. */ } }
  const field = document.createElement("textarea"); field.value = value; field.readOnly = true; field.style.cssText = "position:fixed;opacity:0"; document.body.append(field); field.select();
  const copied = document.execCommand("copy"); field.remove(); if (!copied) throw new Error("Copying is blocked");
}
/**
 * One set of sharing choices for the whole site. It only ever opens something or
 * copies something, and says exactly that. It cannot know whether anyone posted.
 */
export function ShareOptions({ content, picture, onEvent, focusFirst = false }: { content: ShareContent; picture?: Picture; onEvent?: (event: ShareEvent) => void; focusFirst?: boolean }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null), [notice, setNotice] = useState(""), [can, setCan] = useState({ share: false, files: false, image: false });
  const first = useRef<HTMLButtonElement>(null);
  const source = picture?.url, name = picture?.name;
  // The picture has to be ready before the tap: browsers only open the share sheet straight from one.
  useEffect(() => {
    if (!source || !name) return;
    const stop = new AbortController();
    fetch(source, { signal: stop.signal }).then(async (response) => { if (!response.ok) throw new Error("No picture"); const blob = await response.blob(); setLoaded({ url: source, file: new File([blob], name, { type: "image/png" }), failed: false }); }).catch(() => { if (!stop.signal.aborted) setLoaded({ url: source, file: null, failed: true }); });
    return () => stop.abort();
  }, [source, name]);
  const current = loaded?.url === source ? loaded : null, file = current?.file ?? null;
  useEffect(() => {
    const share = typeof navigator.share === "function"; let files = false;
    try { files = Boolean(share && file && navigator.canShare?.({ files: [file] })); } catch { files = false; }
    // Browser abilities can only be read after the page is on screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCan({ share, files, image: typeof ClipboardItem === "function" && Boolean(navigator.clipboard?.write) });
  }, [file]);
  useEffect(() => { if (focusFirst) first.current?.focus(); }, [focusFirst]);

  async function openDevice(withPicture: boolean) {
    try {
      // Several apps drop a separate link when a picture is attached, so the link travels in the text.
      await navigator.share(withPicture && file ? { files: [file], text: shareText(content) } : { title: content.title, text: content.text, url: content.url });
      onEvent?.("handoff"); setNotice("");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice("Your browser wouldn’t open its share menu. Copy the text and link instead.");
    }
  }
  async function copy(value: string, done: string) { try { await copyText(value); onEvent?.("copy"); setNotice(done); } catch { setNotice("Your browser blocked copying. Select the link below and copy it."); } }
  async function copyPicture() { if (!file) return; try { await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]); onEvent?.("copy"); setNotice("Picture copied. It doesn’t carry the link, so paste that too."); } catch { setNotice("Your browser won’t copy pictures. Save it instead."); } }
  function save() { if (!file) return; const link = document.createElement("a"), url = URL.createObjectURL(file); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); onEvent?.("save"); setNotice("Picture saved to your downloads."); }

  return (
    <div className="share">
      <div className="share__main">
        {can.share ? <button type="button" ref={first} className="share__primary" onClick={() => void openDevice(can.files)}>Share</button> : null}
        <button type="button" ref={can.share ? undefined : first} className={can.share ? "" : "share__primary"} onClick={() => void copy(shareText(content), "Text and link copied.")}>Copy text and link</button>
        <button type="button" onClick={() => void copy(content.url, "Link copied.")}>Copy link</button>
        {picture ? <>{can.image ? <button type="button" disabled={!file} onClick={() => void copyPicture()}>Copy picture</button> : null}<button type="button" disabled={!file} onClick={save}>{file || current?.failed ? "Save picture" : "Preparing picture"}</button></> : null}
      </div>
      <p className="share__notice" role="status">{notice || (current?.failed ? "The picture couldn’t be made. Text and links still work." : "")}</p>
      <ul className="share__targets" aria-label="Open in another app">
        {shareTargets.map((target) => <li key={target.id}><a href={target.href(content)} {...(target.id === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })} onClick={() => { onEvent?.("handoff"); setNotice(target.carries === "link only" ? `${target.name} takes only the link, so add your own words there.` : `Opened ${target.name}. Nothing is posted until you post it.`); }}>{target.name}</a></li>)}
      </ul>
      <label className="share__link">Link<input readOnly value={content.url} onFocus={(event) => event.currentTarget.select()} /></label>
    </div>
  );
}
