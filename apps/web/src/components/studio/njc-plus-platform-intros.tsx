"use client";

import { useEffect, useState } from "react";
import { Field, NoticeLine, NumberInput, useStudioRequest } from "@/components/studio/desk-form";
import { GuidedEntityPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import { Button } from "@/components/ui/button";

type Intro = { id: string; title: string; durationMs: number; blackGapMs: number; status: "inactive" | "active" | "archived"; media: { id: string; filename: string; blobUrl: string } };
const endpoint = "/api/v1/studio/njc-plus/intros";

export function NjcPlusPlatformIntros({ media }: { media: GuidedOption[] }) {
  const [intros, setIntros] = useState<Intro[] | null>(null);
  const [title, setTitle] = useState("");
  const [mediaAssetId, setMediaAssetId] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [blackGapMs, setBlackGapMs] = useState(2_500);
  const { busy, notice, setNotice, send } = useStudioRequest();
  const selected = media.find((item) => item.value === mediaAssetId);

  async function load() {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const payload = await response.json() as { data?: Intro[]; error?: { message?: string } };
      setIntros(payload.data ?? []);
      if (!response.ok) setNotice({ tone: "error", text: payload.error?.message ?? "The intros could not be loaded." });
    } catch { setIntros([]); setNotice({ tone: "error", text: "Studio could not be reached. Reload to try again." }); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, []);
  async function act(body: Record<string, unknown>, success: string) { if (await send(endpoint, body, success)) { await load(); return true; } return false; }

  const active = intros?.find((intro) => intro.status === "active");
  const others = intros?.filter((intro) => intro.status === "inactive") ?? [];
  const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(/\.0$/, "")} seconds`;
  return (
    <div className="title-editor__form">
      <NoticeLine notice={notice} />
      <section className="desk-section">
        <header><h2>Playing now</h2></header>
        {active ? <div className="desk-picked"><video src={active.media.blobUrl} className="desk-media" controls preload="metadata" aria-label={active.title} /><p><strong>{active.title}</strong>, {seconds(active.durationMs)}, then {seconds(active.blackGapMs)} of black.</p><div className="desk-actions"><Button variant="outline" disabled={busy} onClick={() => void act({ action: "archive", id: active.id }, `${active.title} no longer plays.`)}>Stop using it</Button></div></div> : <p className="desk-none">{intros ? "No intro is playing. Originals start straight away." : "Loading intros"}</p>}
      </section>
      {others.length ? <section className="desk-section"><header><h2>Ready to use</h2></header><ul className="desk-list">{others.map((intro) => <li key={intro.id}><strong>{intro.title}</strong><span className="composer__order"><button type="button" disabled={busy} onClick={() => void act({ action: "activate", id: intro.id }, `${intro.title} now plays before originals.`)}>Use this one</button><button type="button" disabled={busy} onClick={() => void act({ action: "archive", id: intro.id }, `${intro.title} was archived.`)}>Archive</button></span><span>{seconds(intro.durationMs)}, {intro.media.filename}</span></li>)}</ul></section> : null}
      <section className="desk-section">
        <header><h2>Add an intro</h2></header>
        <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void act({ action: "create", title, mediaAssetId, durationMs, blackGapMs }, "Added. Choose “Use this one” when you want it to play.").then((done) => { if (done) { setTitle(""); setMediaAssetId(null); setDurationMs(null); } }); }}>
          <div className="desk-form__grid">
            <Field label="Name"><input required minLength={3} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
            <Field label="Black afterwards, in seconds"><NumberInput step="0.1" value={blackGapMs / 1000} onChange={(value) => setBlackGapMs(Math.min(10_000, Math.round((value ?? 0) * 1000)))} /></Field>
            <div className="desk-field is-wide"><span>Video</span><GuidedEntityPicker label="Intro video" value={mediaAssetId} options={media} placeholder={media.length ? "Choose from the media library" : "Upload a public video to the media library first"} onChange={(value) => { setMediaAssetId(value); setDurationMs(null); }} /></div>
            {typeof selected?.metadata?.url === "string" ? <video key={selected.value} src={selected.metadata.url} className="desk-media is-wide" controls preload="metadata" aria-label="Intro preview" onLoadedMetadata={(event) => setDurationMs(Math.round(event.currentTarget.duration * 1_000))} /> : null}
          </div>
          <div className="desk-actions"><Button type="submit" disabled={busy || title.trim().length < 3 || !mediaAssetId || !durationMs || durationMs < 250}>Add intro</Button></div>
        </form>
      </section>
    </div>
  );
}
