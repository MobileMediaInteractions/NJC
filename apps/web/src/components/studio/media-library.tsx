"use client";
/* Library files can predate the configured Image host allowlist. */
/* eslint-disable @next/next/no-img-element */
import { upload } from "@vercel/blob/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Field, NoticeLine, type Notice } from "@/components/studio/desk-form";
import { Button } from "@/components/ui/button";

type Usage = { id: string; product: string; ownerType: string; ownerId: string; field: string };
type Asset = { id: string; blobUrl: string; filename: string; mimeType: string; size: number; width: number | null; height: number | null; durationMs: number | null; altText: string | null; credit: string | null; copyright: string | null; license: string | null; processingStatus: string; visibility: string; source: string; usageCount: number; usages: Usage[]; deletedAt: string | null; createdAt: string; uploadedBySnapshot: { name?: string } | null };
type Payload = { data?: Asset[]; meta?: { total: number }; error?: { message?: string } };

const kinds = [["all", "All types"], ["image", "Pictures"], ["video", "Video"], ["audio", "Audio"], ["document", "Documents"]] as const;
const states = [["all", "Any"], ["ready", "Ready"], ["uploaded", "Uploaded"], ["processing", "Processing"], ["failed", "Failed"]] as const;
const uses = [["all", "Used or not"], ["used", "In use"], ["orphaned", "Not used"]] as const;
const places = [["active", "Library"], ["deleted", "Trash"], ["all", "Both"]] as const;
const orders = [["createdAt", "Newest"], ["filename", "Name"], ["size", "Largest"], ["mimeType", "Type"], ["usage", "Most used"]] as const;
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/New_York" });
const pageSize = 24;

export function MediaLibrary() {
  const publicInput = useRef<HTMLInputElement>(null), privateInput = useRef<HTMLInputElement>(null), request = useRef(0);
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [view, setView] = useState<"pictures" | "list">("pictures");
  const [filters, setFilters] = useState({ q: "", type: "all", status: "all", usage: "all", deleted: "active", sort: "createdAt", page: 1 });
  const narrow = (change: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...change }));

  const load = useCallback(async () => {
    const mine = ++request.current;
    const query = new URLSearchParams({ ...filters, direction: ["filename", "mimeType"].includes(filters.sort) ? "asc" : "desc", page: String(filters.page), pageSize: String(pageSize) });
    const response = await fetch(`/api/v1/studio/media?${query}`).catch(() => null);
    const payload = await response?.json().catch(() => null) as Payload | null;
    // An answer to an earlier search must not replace a newer one.
    if (mine !== request.current) return;
    if (!response?.ok || !payload?.data) { setFailed(true); return; }
    setFailed(false); setAssets(payload.data); setTotal(payload.meta?.total ?? 0);
  }, [filters]);
  useEffect(() => { const timer = setTimeout(() => void load(), 250); return () => clearTimeout(timer); }, [load]);

  async function add(files: File[], visibility: "public" | "private") {
    setNotice(null);
    const problems: string[] = [];
    for (const [index, file] of files.entries()) {
      const label = files.length > 1 ? `${file.name}, ${index + 1} of ${files.length}` : file.name;
      setProgress(`Uploading ${label}`);
      try {
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        const sha256 = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
        await upload(`${visibility === "private" ? "preview-media" : "media"}/${file.name}`, file, { access: visibility, handleUploadUrl: visibility === "private" ? "/api/v1/studio/media/private-client-upload" : "/api/v1/studio/media/client-upload", clientPayload: JSON.stringify({ filename: file.name, sha256, source: "media-library" }), onUploadProgress: ({ percentage }) => setProgress(`Uploading ${label}: ${Math.round(percentage)}%`) });
      } catch (error) { problems.push(`${file.name}: ${error instanceof Error ? error.message : "could not be uploaded"}`); }
    }
    setProgress("");
    const added = files.length - problems.length;
    setNotice(problems.length ? { tone: "error", text: `${added ? `${added} uploaded. ` : ""}Not uploaded: ${problems.join("; ")}` } : { tone: "ok", text: `${added === 1 ? "File" : `${added} files`} uploaded. Details can take a minute to appear.` });
    await load();
  }

  async function change(asset: Asset, body: Record<string, unknown>, done: string) {
    const response = await fetch("/api/v1/studio/media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: asset.id, ...body }) }).catch(() => null);
    const payload = await response?.json().catch(() => null) as Payload | null;
    setNotice(response?.ok ? { tone: "ok", text: done } : { tone: "error", text: payload?.error?.message ?? "That change was not saved." });
    if (response?.ok) await load();
    return Boolean(response?.ok);
  }

  async function erase(asset: Asset) {
    const response = await fetch(`/api/v1/studio/media?id=${encodeURIComponent(asset.id)}`, { method: "DELETE" }).catch(() => null);
    const payload = await response?.json().catch(() => null) as Payload | null;
    setNotice(response?.ok ? { tone: "ok", text: `${asset.filename} is deleted for good.` } : { tone: "error", text: payload?.error?.message ?? "The file was not deleted." });
    await load();
  }

  const select = (label: string, key: "type" | "status" | "usage" | "deleted" | "sort", options: readonly (readonly [string, string])[]) => <Field label={label}><select value={filters[key]} onChange={(event) => narrow({ [key]: event.target.value })}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></Field>;
  const filtered = Boolean(filters.q) || filters.type !== "all" || filters.status !== "all" || filters.usage !== "all" || filters.deleted !== "active";
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <input ref={publicInput} type="file" multiple hidden aria-label="Files to upload" accept="image/*,video/*,audio/*,.vtt,.pdf" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; if (files.length) void add(files, "public"); }} />
      <input ref={privateInput} type="file" multiple hidden aria-label="Private files to upload" accept="video/*,audio/*,.vtt" onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; if (files.length) void add(files, "private"); }} />
      <header className="desk-head">
        <div><h1>Media library</h1><p>Every picture, recording and document used across the Courier. Private files are only for Courier Cut screenings and can’t be published.</p></div>
        <div className="desk-actions"><Button variant="outline" disabled={Boolean(progress)} onClick={() => privateInput.current?.click()}>Upload a private file</Button><Button disabled={Boolean(progress)} onClick={() => publicInput.current?.click()}>Upload</Button></div>
      </header>
      {progress ? <p className="desk-notice" role="status">{progress}</p> : <NoticeLine notice={notice} />}
      <div className="media-bar" role="search" aria-label="Media">
        <Field label="File name"><input type="search" value={filters.q} onChange={(event) => narrow({ q: event.target.value })} /></Field>
        {select("Type", "type", kinds)}{select("State", "status", states)}{select("Use", "usage", uses)}{select("Show", "deleted", places)}{select("Order", "sort", orders)}
        <div className="media-bar__view" role="group" aria-label="Layout"><button type="button" aria-pressed={view === "pictures"} onClick={() => setView("pictures")}>Pictures</button><button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button></div>
      </div>
      {failed ? <div className="desk-none" role="alert"><p>The library could not be loaded.</p><p className="media-act"><button type="button" onClick={() => void load()}>Try again</button></p></div>
        : assets === null ? <p className="desk-none">Loading the library.</p>
        : !assets.length ? <p className="desk-none">{filtered ? "Nothing matches. Clear a filter or try another name." : "The library is empty. Upload the first file to use it in a story or title."}</p>
        : view === "pictures" ? (
          <ul className="media-grid">{assets.map((asset) => (
            <li key={asset.id}>
              <div className="media-grid__art">{asset.mimeType.startsWith("image/") ? <img src={asset.blobUrl} alt={asset.altText ?? ""} loading="lazy" /> : <span>{kindOf(asset)}</span>}</div>
              <h2>{asset.filename}</h2>
              <p>{facts(asset)}</p>
              <p>{usedIn(asset)}</p>
              <Actions asset={asset} change={change} erase={erase} />
            </li>
          ))}</ul>
        ) : (
          <div className="overflow-x-auto"><table className="desk-table"><thead><tr><th>File</th><th>Details</th><th>Use</th><th>Added</th><th>Actions</th></tr></thead><tbody>{assets.map((asset) => (
            <tr key={asset.id}><td><strong>{asset.filename}</strong><small>{asset.credit ? `Credit: ${asset.credit}` : "No credit"}</small></td><td>{kindOf(asset)}<small>{facts(asset)}</small></td><td>{usedIn(asset)}</td><td>{day.format(new Date(asset.createdAt))}<small>{asset.uploadedBySnapshot?.name ?? "Unknown"}</small></td><td><Actions asset={asset} change={change} erase={erase} /></td></tr>
          ))}</tbody></table></div>
        )}
      {assets?.length ? <nav className="desk-pages" aria-label="Pages"><span>{total.toLocaleString("en-US")} {total === 1 ? "file" : "files"}, page {filters.page} of {pages}</span><span className="desk-actions"><Button variant="outline" disabled={filters.page <= 1} onClick={() => narrow({ page: filters.page - 1 })}>Previous</Button><Button variant="outline" disabled={filters.page >= pages} onClick={() => narrow({ page: filters.page + 1 })}>Next</Button></span></nav> : null}
    </>
  );
}

function Actions({ asset, change, erase }: { asset: Asset; change: (asset: Asset, body: Record<string, unknown>, done: string) => Promise<boolean>; erase: (asset: Asset) => Promise<void> }) {
  const [open, setOpen] = useState<"" | "details" | "erase">("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ altText: asset.altText ?? "", credit: asset.credit ?? "", copyright: asset.copyright ?? "", license: asset.license ?? "" });
  const act = async (work: () => Promise<unknown>) => { setBusy(true); try { await work(); } finally { setBusy(false); } };
  if (open === "details") return (
    <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void act(async () => { if (await change(asset, { altText: form.altText.trim() || null, credit: form.credit.trim() || null, copyright: form.copyright.trim() || null, license: form.license.trim() || null }, `Details saved for ${asset.filename}.`)) setOpen(""); }); }}>
      <div className="grid gap-3 pt-2">
        {asset.mimeType.startsWith("image/") ? <Field label="Describe the picture" hint="For readers who can’t see it."><textarea rows={3} maxLength={500} value={form.altText} onChange={(event) => setForm({ ...form, altText: event.target.value })} /></Field> : null}
        <Field label="Credit"><input value={form.credit} onChange={(event) => setForm({ ...form, credit: event.target.value })} /></Field>
        <Field label="Copyright"><input value={form.copyright} onChange={(event) => setForm({ ...form, copyright: event.target.value })} /></Field>
        <Field label="License"><input value={form.license} onChange={(event) => setForm({ ...form, license: event.target.value })} /></Field>
      </div>
      <div className="desk-actions"><Button size="sm" disabled={busy}>Save details</Button><Button type="button" size="sm" variant="outline" onClick={() => setOpen("")}>Cancel</Button></div>
    </form>
  );
  if (open === "erase") return <div role="alertdialog" aria-label={`Delete ${asset.filename} for good`}><p>This can’t be undone.</p><div className="media-act"><button type="button" className="is-final" disabled={busy} onClick={() => void act(() => erase(asset))}>Delete for good</button><button type="button" onClick={() => setOpen("")}>Keep it</button></div></div>;
  return (
    <div className="media-act">
      <a href={asset.visibility === "private" ? `/api/v1/studio/media/${asset.id}/content` : asset.blobUrl} target="_blank" rel="noreferrer">Open</a>
      {asset.deletedAt ? <><button type="button" disabled={busy} onClick={() => void act(() => change(asset, { action: "restore" }, `${asset.filename} is back in the library.`))}>Restore</button><button type="button" className="is-final" disabled={busy || asset.usageCount > 0} title={asset.usageCount ? "Remove it everywhere it’s used first" : undefined} onClick={() => setOpen("erase")}>Delete for good</button></>
        : <><button type="button" onClick={() => setOpen("details")}>Edit details</button><button type="button" disabled={busy} onClick={() => void act(() => change(asset, { action: "soft_delete" }, `${asset.filename} moved to Trash.`))}>Move to Trash</button></>}
    </div>
  );
}

const productNames: Record<string, string> = { newsroom: "a story", story: "a story", "njc-plus": "NJC+", njc_plus: "NJC+", mag_engine: "a magazine", "mag-engine": "a magazine", press: "the press kit" };
function usedIn(asset: Asset) {
  if (!asset.usageCount) return "Not used anywhere";
  const names = [...new Set(asset.usages.map((usage) => productNames[usage.product] ?? usage.product.replaceAll(/[_-]/g, " ")))];
  return `Used ${asset.usageCount === 1 ? "once" : `${asset.usageCount} times`}${names.length ? `, in ${names.join(" and ")}` : ""}`;
}
function kindOf(asset: Asset) { return asset.mimeType.startsWith("image/") ? "Picture" : asset.mimeType.startsWith("video/") ? "Video" : asset.mimeType.startsWith("audio/") ? "Audio" : asset.mimeType.includes("vtt") ? "Captions" : "Document"; }
function facts(asset: Asset) {
  const seconds = asset.durationMs ? Math.round(asset.durationMs / 1_000) : 0;
  return [asset.visibility === "private" ? "Private" : "", asset.processingStatus === "ready" || asset.processingStatus === "uploaded" ? "" : asset.processingStatus === "failed" ? "Processing failed" : "Processing", asset.width && asset.height ? `${asset.width} by ${asset.height}` : "", seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "", bytes(asset.size)].filter(Boolean).join(", ");
}
function bytes(value: number) { if (!value) return ""; const units = ["B", "KB", "MB", "GB"]; const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), 3); return `${(value / 1024 ** index).toFixed(index > 1 ? 1 : 0)} ${units[index]}`; }
