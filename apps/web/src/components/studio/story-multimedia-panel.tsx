"use client";

import { useEffect, useRef, useState } from "react";
import type { StoryLayout, StoryPresentation } from "@harborline/contracts";
import { storyLayoutLabels, storyLayouts } from "@/lib/story-presentation";
import { validateStoryImage } from "@/lib/media-upload";

type Asset = { id: string; blobUrl: string; filename: string; mimeType: string; altText: string | null; credit: string | null };
type Rows = { gallery: NonNullable<StoryPresentation["gallery"]>; timeline: NonNullable<StoryPresentation["timeline"]>; sources: NonNullable<StoryPresentation["sources"]>; corrections: NonNullable<StoryPresentation["corrections"]> };

/** Layout and supporting media. Every part is optional and is reviewed and versioned with the story. */
export function StoryMultimediaPanel({ value, videoUrl, published, errors, headline, summary, leadImage, onChange, onVideoChange }: {
  headline: string; summary: string; leadImage: string;
  value: StoryPresentation; videoUrl: string; published: boolean; errors: string[];
  onChange: (value: StoryPresentation) => void; onVideoChange: (value: string) => void;
}) {
  const set = (patch: Partial<StoryPresentation>) => onChange({ ...value, ...patch });
  function row<K extends keyof Rows>(key: K, index: number, patch: Partial<Rows[K][number]>) {
    const list = [...((value[key] ?? []) as Rows[K])] as Rows[K][number][];
    list[index] = { ...list[index]!, ...patch };
    set({ [key]: list } as Partial<StoryPresentation>);
  }
  function add<K extends keyof Rows>(key: K, ...items: Rows[K][number][]) { set({ [key]: [...(value[key] ?? []), ...items] } as Partial<StoryPresentation>); }
  function remove(key: keyof Rows, index: number) { set({ [key]: (value[key] ?? []).filter((_, position) => position !== index) } as Partial<StoryPresentation>); }
  function shift(key: "gallery" | "timeline", index: number, by: number) {
    const list = [...(value[key] ?? [])] as unknown[];
    const [item] = list.splice(index, 1); list.splice(index + by, 0, item);
    set({ [key]: list } as Partial<StoryPresentation>);
  }

  return (
    <section className="desk-section story-media" id="presentation" tabIndex={-1} aria-label="Layout and multimedia">
      <header><h2>Layout and multimedia</h2></header>
      {errors.length ? <p className="composer__error" role="alert">{errors[0]}</p> : null}
      <label className="desk-field"><span>Layout</span>
        <select value={value.layout} onChange={(event) => set({ layout: event.target.value as StoryLayout })}>{storyLayouts.map((layout) => <option key={layout} value={layout}>{storyLayoutLabels[layout].name}: {storyLayoutLabels[layout].use.toLowerCase()}</option>)}</select>
      </label>
      <div className="composer__pair">
        <label className="desk-field"><span>Lead photo caption</span><input value={value.imageCaption ?? ""} maxLength={500} onChange={(event) => set({ imageCaption: event.target.value })} /></label>
        <label className="desk-field"><span>Photo credit</span><input value={value.imageCredit ?? ""} maxLength={160} onChange={(event) => set({ imageCredit: event.target.value })} /></label>
      </div>

      <Part title="When it’s shared" open={Boolean(value.social)}>
        <SocialFields value={value.social} headline={headline} summary={summary} leadImage={leadImage} onChange={(social) => set({ social })} />
      </Part>

      <Part title="Video" open={Boolean(videoUrl)}>
        <AddressField id="videoUrl" label="Video address" type="video" value={videoUrl} onChange={onVideoChange} />
        {videoUrl ? <label className="desk-field"><span>Captions file (WebVTT)</span><input type="url" value={value.videoCaptionsUrl ?? ""} placeholder="https://" onChange={(event) => set({ videoCaptionsUrl: event.target.value })} /><small>Captions let deaf readers and anyone watching without sound follow the video.</small></label> : null}
      </Part>

      <Part title="Audio and transcript" open={Boolean(value.audioUrl || value.transcript)}>
        <AddressField label="Audio address" type="audio" value={value.audioUrl ?? ""} onChange={(audioUrl) => set({ audioUrl })} />
        <label className="desk-field"><span>Audio title</span><input value={value.audioTitle ?? ""} maxLength={160} onChange={(event) => set({ audioTitle: event.target.value })} /></label>
        <label className="desk-field"><span>Transcript</span><textarea rows={5} value={value.transcript ?? ""} onChange={(event) => set({ transcript: event.target.value })} /></label>
      </Part>

      <Part title="Key points" count={value.keyPoints?.length} open={Boolean(value.keyPoints?.length)}>
        <label className="desk-field"><span className="sr-only">Key points</span><textarea rows={4} value={(value.keyPoints ?? []).join("\n")} placeholder="One point on each line, up to six" onChange={(event) => set({ keyPoints: event.target.value.split("\n").slice(0, 6) })} /></label>
      </Part>

      <Part title="Photographs" count={value.gallery?.length} open={value.layout === "photo" || Boolean(value.gallery?.length)}>
        <ol className="story-media__rows">{(value.gallery ?? []).map((photo, index) => (
          <li key={`${photo.url}-${index}`} className="story-media__photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="" />
            <div>
              <label className="desk-field"><span>Description for screen readers</span><input value={photo.alt} maxLength={300} aria-invalid={photo.alt.trim().length < 3} onChange={(event) => row("gallery", index, { alt: event.target.value })} /></label>
              <label className="desk-field"><span>Caption</span><input value={photo.caption ?? ""} maxLength={500} onChange={(event) => row("gallery", index, { caption: event.target.value })} /></label>
              <label className="desk-field"><span>Credit</span><input value={photo.credit ?? ""} maxLength={160} onChange={(event) => row("gallery", index, { credit: event.target.value })} /></label>
              <RowButtons index={index} total={value.gallery!.length} onMove={(by) => shift("gallery", index, by)} onRemove={() => remove("gallery", index)} />
            </div>
          </li>
        ))}</ol>
        {(value.gallery?.length ?? 0) < 40 ? <PhotoAdder onAdd={(photos) => add("gallery", ...photos.slice(0, 40 - (value.gallery?.length ?? 0)))} /> : null}
      </Part>

      <Part title="Timeline" count={value.timeline?.length} open={Boolean(value.timeline?.length)}>
        <ol className="story-media__rows">{(value.timeline ?? []).map((item, index) => (
          <li key={index}>
            <div className="composer__pair">
              <label className="desk-field"><span>When</span><input value={item.when} maxLength={80} placeholder="March 2026" onChange={(event) => row("timeline", index, { when: event.target.value })} /></label>
              <label className="desk-field"><span>What happened</span><input value={item.title} maxLength={200} onChange={(event) => row("timeline", index, { title: event.target.value })} /></label>
            </div>
            <label className="desk-field"><span>Detail</span><input value={item.detail ?? ""} maxLength={1000} onChange={(event) => row("timeline", index, { detail: event.target.value })} /></label>
            <RowButtons index={index} total={value.timeline!.length} onMove={(by) => shift("timeline", index, by)} onRemove={() => remove("timeline", index)} />
          </li>
        ))}</ol>
        <div className="composer__row"><button type="button" onClick={() => add("timeline", { when: "", title: "" })}>Add a moment</button></div>
      </Part>

      <Part title="Sources and documents" count={value.sources?.length} open={Boolean(value.sources?.length)}>
        <ol className="story-media__rows">{(value.sources ?? []).map((item, index) => (
          <li key={index}>
            <div className="composer__pair">
              <label className="desk-field"><span>Name</span><input value={item.label} maxLength={200} onChange={(event) => row("sources", index, { label: event.target.value })} /></label>
              <label className="desk-field"><span>Link</span><input type="url" value={item.url ?? ""} placeholder="https://, optional" onChange={(event) => row("sources", index, { url: event.target.value })} /></label>
            </div>
            <RowButtons index={0} total={1} onRemove={() => remove("sources", index)} />
          </li>
        ))}</ol>
        <div className="composer__row"><button type="button" onClick={() => add("sources", { label: "" })}>Add a source</button></div>
      </Part>

      {published || value.corrections?.length ? (
        <Part title="Corrections" count={value.corrections?.length} open={Boolean(value.corrections?.length)}>
          <ol className="story-media__rows">{(value.corrections ?? []).map((item, index) => (
            <li key={item.at}>
              <label className="desk-field"><span>Correction added {new Date(item.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span><textarea rows={3} value={item.text} maxLength={1000} placeholder="Say what was wrong and what is correct." onChange={(event) => row("corrections", index, { text: event.target.value })} /></label>
              <RowButtons index={0} total={1} onRemove={() => remove("corrections", index)} />
            </li>
          ))}</ol>
          <div className="composer__row"><button type="button" onClick={() => add("corrections", { at: new Date().toISOString(), text: "" })}>Add a correction</button></div>
        </Part>
      ) : null}
    </section>
  );
}

function Part({ title, count, open, children }: { title: string; count?: number; open: boolean; children: React.ReactNode }) {
  return <details className="story-media__part" open={open || undefined}><summary>{title}{count ? <span>{count}</span> : null}</summary><div>{children}</div></details>;
}

type Social = NonNullable<StoryPresentation["social"]>;
/** The headline, words and picture other apps receive. Blank fields follow the story. */
function SocialFields({ value = {}, headline, summary, leadImage, onChange }: { value?: Social; headline: string; summary: string; leadImage: string; onChange: (value: Social | undefined) => void }) {
  const set = (patch: Partial<Social>) => { const next = Object.fromEntries(Object.entries({ ...value, ...patch }).filter(([, item]) => item !== undefined && item !== "")) as Social; onChange(Object.keys(next).length ? next : undefined); };
  const image = value.imageUrl || leadImage, x = value.focusX ?? 50, y = value.focusY ?? 50, title = value.headline || headline, words = value.summary || summary;
  return (
    <div className="story-social">
      <label className="desk-field"><span>Headline when shared</span><input value={value.headline ?? ""} maxLength={140} placeholder={headline} onChange={(event) => set({ headline: event.target.value })} /></label>
      <label className="desk-field"><span>Summary when shared</span><textarea rows={2} value={value.summary ?? ""} maxLength={220} placeholder={summary} onChange={(event) => set({ summary: event.target.value })} /></label>
      <label className="desk-field"><span>Different picture</span><input type="url" value={value.imageUrl ?? ""} placeholder="Uses the lead photo" onChange={(event) => set({ imageUrl: event.target.value })} /></label>
      <AssetList type="image" onPick={(asset) => set({ imageUrl: asset.blobUrl, imageAlt: asset.altText ?? value.imageAlt })} />
      {value.imageUrl ? <label className="desk-field"><span>Description of this picture</span><input value={value.imageAlt ?? ""} maxLength={300} required onChange={(event) => set({ imageAlt: event.target.value })} /></label> : null}
      {image ? <div className="story-social__focus"><p>Keep this part in view</p>
        <button type="button" aria-label={`Set the point to keep in view. Now ${x} percent across, ${y} percent down.`} onClick={(event) => { if (!event.detail) return; const box = event.currentTarget.getBoundingClientRect(); set({ focusX: Math.round(((event.clientX - box.left) / box.width) * 100), focusY: Math.round(((event.clientY - box.top) / box.height) * 100) }); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" /><i style={{ left: `${x}%`, top: `${y}%` }} /></button>
        <div className="composer__pair"><label className="desk-field"><span>Across</span><input type="range" min={0} max={100} value={x} onChange={(event) => set({ focusX: Number(event.target.value) })} /></label><label className="desk-field"><span>Down</span><input type="range" min={0} max={100} value={y} onChange={(event) => set({ focusY: Number(event.target.value) })} /></label></div></div> : null}
      <p className="composer__hint">{[...title].length > 90 ? "This headline is long. Some apps will cut it. " : ""}{words && [...words].length < 40 ? "The summary is very short. " : ""}After publishing, check it in <a href="/studio/previews" target="_blank" rel="noopener">Link previews</a>.</p>
    </div>
  );
}

function RowButtons({ index, total, onMove, onRemove }: { index: number; total: number; onMove?: (by: number) => void; onRemove: () => void }) {
  return (
    <div className="composer__row">
      {onMove && total > 1 ? <><button type="button" disabled={index === 0} onClick={() => onMove(-1)}>Move up</button><button type="button" disabled={index === total - 1} onClick={() => onMove(1)}>Move down</button></> : null}
      <button type="button" onClick={onRemove}>Remove</button>
    </div>
  );
}

function AddressField({ id, label, type, value, onChange }: { id?: string; label: string; type: "video" | "audio"; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label className="desk-field"><span>{label}</span><input id={id} type="url" value={value} placeholder="https://" onChange={(event) => onChange(event.target.value)} /></label>
      <AssetList type={type} onPick={(asset) => onChange(asset.blobUrl)} />
    </div>
  );
}

function AssetList({ type, onPick }: { type: "image" | "video" | "audio"; onPick: (asset: Asset) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ rows: Asset[]; status: "loading" | "ready" | "error" }>({ rows: [], status: "loading" });
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/studio/media?type=${type}&visibility=public&pageSize=12&q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        setState({ rows: (await response.json()).data, status: "ready" });
      } catch { if (!controller.signal.aborted) setState({ rows: [], status: "error" }); }
    }, query ? 180 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query, type]);
  if (!open) return <div className="composer__row"><button type="button" onClick={() => setOpen(true)}>Choose from the media library</button></div>;
  return (
    <div className="story-media__library">
      <input type="search" aria-label="Search the media library" placeholder="Search by file name" value={query} onChange={(event) => setQuery(event.target.value)} />
      {state.rows.length ? <ul>{state.rows.map((asset) => (
        <li key={asset.id}><button type="button" onClick={() => { onPick(asset); if (type !== "image") setOpen(false); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {type === "image" ? <img src={asset.blobUrl} alt="" loading="lazy" /> : null}<span>{asset.filename}</span>
        </button></li>
      ))}</ul> : <p className="desk-none">{state.status === "loading" ? "Loading the library" : state.status === "error" ? "The media library could not be loaded." : `No ${type} files match.`}</p>}
      <div className="composer__row"><button type="button" onClick={() => setOpen(false)}>Close library</button></div>
    </div>
  );
}

function PhotoAdder({ onAdd }: { onAdd: (photos: Rows["gallery"]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  async function upload(files: FileList) {
    const added: Rows["gallery"] = [];
    const problems: string[] = [];
    for (const [index, file] of [...files].entries()) {
      const problem = validateStoryImage(file);
      if (problem) { problems.push(`${file.name}: ${problem}`); continue; }
      setStatus(`Uploading ${index + 1} of ${files.length}`);
      const body = new FormData(); body.set("file", file);
      try {
        const response = await fetch("/api/v1/studio/media", { method: "POST", body });
        const payload = await response.json().catch(() => null);
        if (response.ok) added.push({ url: payload.data.url, alt: "" });
        else problems.push(`${file.name}: ${payload?.error?.message ?? "could not be uploaded."}`);
      } catch { problems.push(`${file.name}: the media service could not be reached.`); }
    }
    if (added.length) onAdd(added);
    setStatus(problems.length ? problems.join(" ") : `${added.length} added. Describe each photograph before you submit.`);
    if (input.current) input.current.value = "";
  }
  return (
    <div>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { if (event.target.files?.length) void upload(event.target.files); }} />
      <div className="composer__row"><button type="button" onClick={() => input.current?.click()}>Upload photographs</button></div>
      <AssetList type="image" onPick={(asset) => onAdd([{ url: asset.blobUrl, alt: asset.altText ?? "", ...(asset.credit ? { credit: asset.credit } : {}) }])} />
      <p role="status" className="composer__hint">{status}</p>
    </div>
  );
}
