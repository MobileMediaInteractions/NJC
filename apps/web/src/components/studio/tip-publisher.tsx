"use client";

import { PublicLink } from "@/components/studio/public-link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { TipDraft } from "@/lib/tip-text";

type Draft = Omit<TipDraft, "removed">;
/** Appears once a tip is closed. The form is already filled in from the tip, so publishing is a read-through and one press. */
export function TipPublisher({ id, draft, removed, live }: { id: string; draft: Draft; removed: string[]; live: { slug: string; public: boolean } | null }) {
  const router = useRouter(), [open, setOpen] = useState(false), [value, setValue] = useState(draft), [busy, setBusy] = useState(false), [said, setSaid] = useState(""), [links, setLinks] = useState(draft.links.join("\n"));
  const isPublic = Boolean(live?.public);
  async function send(method: "POST" | "DELETE") {
    setBusy(true); setSaid("");
    try {
      const response = await fetch(`/api/v1/studio/tips/${id}/publish`, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? JSON.stringify({ ...value, links: links.split("\n").map((line) => line.trim()).filter(Boolean) }) : undefined }), json = await response.json().catch(() => null);
      if (!response.ok) { setSaid(json?.error?.message ?? "Nothing was changed."); return; }
      setSaid(method === "POST" ? isPublic ? "Updated." : "Published." : "Taken down."); setOpen(false); router.refresh();
    } catch { setSaid("The connection dropped. Reload to check whether it went through."); } finally { setBusy(false); }
  }
  return (
    <div className="tip-publish">
      <div className="tip-publish__row">{open ? null : <button type="button" className={isPublic ? "" : "is-main"} onClick={() => setOpen(true)}>{isPublic ? "Edit public tip" : "Publish tip"}</button>}{isPublic ? <><PublicLink href={`/tips/${live!.slug}`} target="_blank">See it on the site</PublicLink><button type="button" disabled={busy} onClick={() => void send("DELETE")}>Take it down</button></> : null}<span role="status">{said}</span></div>
      {open ? <form onSubmit={(event) => { event.preventDefault(); void send("POST"); }}>
        <p>The sender’s name and email are never published.{removed.length ? ` We also took ${removed.join(" and ")} out of the text.` : ""} Read it through for anything else that could identify them.</p>
        <label>Headline<input value={value.headline} required minLength={4} maxLength={180} onChange={(event) => setValue({ ...value, headline: event.target.value })} /></label>
        <label>Text<textarea rows={6} value={value.body} maxLength={10_000} onChange={(event) => setValue({ ...value, body: event.target.value })} /></label>
        {value.images.map((image, index) => <div key={image.url} className="tip-publish__picture">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="" referrerPolicy="no-referrer" /><label>Describe this picture<input value={image.alt} required minLength={3} maxLength={300} onChange={(event) => setValue({ ...value, images: value.images.map((item, at) => (at === index ? { ...item, alt: event.target.value } : item)) })} /></label><button type="button" onClick={() => setValue({ ...value, images: value.images.filter((_, at) => at !== index) })}>Leave out</button></div>)}
        <label>Links, one on each line<textarea rows={Math.max(2, links.split("\n").length)} value={links} spellCheck={false} onChange={(event) => setLinks(event.target.value)} /></label>
        <div className="tip-publish__row"><button type="submit" className="is-main" disabled={busy}>{isPublic ? "Update" : "Publish now"}</button><button type="button" onClick={() => setOpen(false)}>Cancel</button></div>
      </form> : null}
    </div>
  );
}
