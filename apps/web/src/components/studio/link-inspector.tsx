"use client";

import { useState } from "react";
import { copyText } from "@/components/share/share-options";
import type { Preview } from "@/lib/social/inspect";

const crops = [{ name: "Wide card", note: "X, Facebook, LinkedIn, Discord", ratio: "1200 / 630" }, { name: "Square crop", note: "Some chat apps and small screens", ratio: "1 / 1" }] as const;
/** Shows what other apps receive for a public page. The cards are simulations, and say so. */
export function LinkInspector({ start = "/", canRefresh, suggestions }: { start?: string; canRefresh: boolean; suggestions: Array<{ name: string; path: string }> }) {
  const [address, setAddress] = useState(start), [preview, setPreview] = useState<Preview | null>(null), [busy, setBusy] = useState(false), [said, setSaid] = useState("");
  async function look(value = address) { setBusy(true); setSaid(""); setAddress(value); try { const response = await fetch(`/api/v1/studio/previews?address=${encodeURIComponent(value)}`), json = await response.json(); if (response.ok) setPreview(json.data); else { setPreview(null); setSaid(json.error.message); } } catch { setSaid("The page couldn’t be read. Check your connection."); } finally { setBusy(false); } }
  async function refresh() { setBusy(true); const response = await fetch("/api/v1/studio/previews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }) }).catch(() => null); await look(); setSaid(response?.ok ? "Refreshed on our side. Apps that saved the old preview decide for themselves when to look again." : "It couldn’t be refreshed."); }
  const shownPicture = preview?.image ? (() => { try { const url = new URL(preview.image); return `${url.pathname}${url.search}`; } catch { return ""; } })() : "";
  return (
    <div className="inspect">
      <form onSubmit={(event) => { event.preventDefault(); void look(); }}><label>Page address<input value={address} onChange={(event) => setAddress(event.target.value)} required /></label><button type="submit" disabled={busy}>{busy ? "Reading" : "Check preview"}</button></form>
      <p className="inspect__try">Try {suggestions.map((item) => <button key={item.path} type="button" onClick={() => void look(item.path)}>{item.name}</button>)}</p>
      <p role="status">{said}</p>
      {preview ? <div className="inspect__result">
        <div><h2>How it may look</h2><p>Simulated here from what the page sends. Each app draws its own.</p><div className="inspect__cards">{crops.map((crop) => <figure key={crop.name}>
          {shownPicture ? /* A staff check of the exact file other apps fetch, so it must not be optimised. */ /* eslint-disable-next-line @next/next/no-img-element */ <img src={shownPicture} alt={preview.imageAlt} style={{ aspectRatio: crop.ratio }} /> : <span className="inspect__none" style={{ aspectRatio: crop.ratio }}>No picture</span>}
          <figcaption><small>{preview.siteName}</small><strong>{preview.title || "No title"}</strong><span>{preview.description}</span></figcaption><p>{crop.name}: {crop.note}</p></figure>)}</div></div>
        <div><h2>{preview.warnings.length ? `${preview.warnings.length} ${preview.warnings.length === 1 ? "thing" : "things"} to look at` : "Nothing to fix"}</h2>{preview.warnings.length ? <ul className="inspect__warnings">{preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
          <dl>{([["Final address", preview.finalUrl], ["Lasting address", preview.canonical], ["Title", preview.title], ["Description", preview.description], ["Picture", preview.image], ["Picture description", preview.imageAlt], ["Picture size", preview.width ? `${preview.width} by ${preview.height}` : ""], ["Kind", preview.type], ["Search engines", preview.robots.includes("noindex") ? "Asked to stay out" : "Allowed"], ["Answer", String(preview.status)]] as const).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || "Missing"}</dd></div>)}</dl>
          <div className="inspect__actions"><button type="button" onClick={() => void copyText(preview.finalUrl).then(() => setSaid("Address copied."), () => setSaid("Your browser blocked copying."))}>Copy address</button>{shownPicture ? <a href={shownPicture} download>Download picture</a> : null}{canRefresh ? <button type="button" disabled={busy} onClick={() => void refresh()}>Refresh this page</button> : null}</div></div>
      </div> : null}
    </div>
  );
}
