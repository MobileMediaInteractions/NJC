"use client";

import { useEffect, useState } from "react";
import { Field, NoticeLine, NumberInput, useStudioRequest } from "@/components/studio/desk-form";
import { GuidedEntityPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import { introSlotNames, introSlots, introStill, type IntroSlot } from "@/lib/njc-plus-intros";
import { Button } from "@/components/ui/button";

type Intro = { id: string; slot: IntroSlot; title: string; durationMs: number; blackGapMs: number; status: "inactive" | "active" | "archived"; media: { id: string; filename: string; blobUrl: string } };
const endpoint = "/api/v1/studio/njc-plus/intros";

export function NjcPlusPlatformIntros({ media }: { media: GuidedOption[] }) {
  const [intros, setIntros] = useState<Intro[] | null>(null);
  const [title, setTitle] = useState("");
  const [mediaAssetId, setMediaAssetId] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [blackGapMs, setBlackGapMs] = useState(1_000);
  const [slot, setSlot] = useState<IntroSlot>("njc_plus");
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

  const seconds = (ms: number) => { const value = (ms / 1000).toFixed(1).replace(/\.0$/, ""); return `${value} ${value === "1" ? "second" : "seconds"}`; };
  return (
    <div className="title-editor__form">
      <NoticeLine notice={notice} />
      {introSlots.map((place) => {
        const here = intros?.filter((intro) => intro.slot === place) ?? [], active = here.find((intro) => intro.status === "active"), ready = here.filter((intro) => intro.status === "inactive");
        return (
          <section key={place} className="desk-section">
            <header><h2>{introSlotNames[place].name}</h2></header>
            <p className="composer__hint">{introSlotNames[place].plays}.</p>
            {intros === null ? <p className="desk-none">Loading</p> : active ? null : <p className="desk-none">{place === "njc_plus" ? "Nothing is playing. These originals start straight away." : `Nothing is playing here, so the ${place === "special" ? "NJC or NJC+" : "NJC+"} intro is used if there is one.`}</p>}
            {[...(active ? [active] : []), ...ready].map((intro) => (
              <div key={intro.id} className="desk-picked">
                <video src={intro.media.blobUrl} poster={introStill(intro.media.blobUrl)} className="desk-media" controls playsInline preload="metadata" aria-label={intro.title} />
                <p><strong>{intro.title}</strong>, {seconds(intro.durationMs)}, then {seconds(intro.blackGapMs)} of black. {intro.status === "active" ? "Playing now." : "Not playing."}</p>
                <div className="desk-actions">
                  {intro.status === "active" ? null : <Button disabled={busy} onClick={() => void act({ action: "activate", id: intro.id }, `${intro.title} now plays before ${introSlotNames[place].name} originals.`)}>Use this one</Button>}
                  <Button variant="outline" disabled={busy} onClick={() => void act({ action: "archive", id: intro.id }, intro.status === "active" ? "Stopped. It no longer plays." : "Removed from this list.")}>{intro.status === "active" ? "Stop playing it" : "Remove"}</Button>
                </div>
              </div>
            ))}
          </section>
        );
      })}
      <section className="desk-section">
        <header><h2>Add an intro</h2></header>
        <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void act({ action: "create", slot, title, mediaAssetId, durationMs, blackGapMs }, "Added. Choose “Use this one” when you want it to play.").then((done) => { if (done) { setTitle(""); setMediaAssetId(null); setDurationMs(null); } }); }}>
          <div className="desk-form__grid">
            <Field label="Name"><input required minLength={3} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
            <Field label="Plays before"><select value={slot} onChange={(event) => setSlot(event.target.value as IntroSlot)}>{introSlots.map((place) => <option key={place} value={place}>{introSlotNames[place].name}: {introSlotNames[place].plays.toLowerCase()}</option>)}</select></Field>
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
