"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { StoryPicker } from "@/components/studio/story-picker";
import type { V3HomepageModuleKey, V3LeadArrangement, V3Presentation } from "@/lib/site-settings";
import { toLocalDateTimeInput } from "@/lib/local-datetime";

type Home = V3Presentation["home"];
export type HomepageRevision = { revision: number; reason: string; by: string; at: string; home: Home };

const arrangements: Array<{ value: V3LeadArrangement; label: string; detail: string }> = [
  { value: "auto", label: "Automatic", detail: "Fits the stories available" },
  { value: "single", label: "One lead", detail: "A single story clearly matters most" },
  { value: "pair", label: "Two leads", detail: "Two stories share the top" },
  { value: "cinematic", label: "Picture lead", detail: "One strong photograph across the page" },
];
const modules: Record<V3HomepageModuleKey, { label: string; detail: string }> = {
  run: { label: "Latest news line", detail: "Newest stories beside the lead, in time order" },
  watch: { label: "Watch", detail: "Stories with video" },
  sections: { label: "Sections", detail: "News, sports and opinion by section" },
  community: { label: "In the Community", detail: "Published community notices" },
  listen: { label: "Listen", detail: "Stories with audio" },
  plus: { label: "NJC+", detail: "Shown only while NJC+ is open to readers" },
  newsletter: { label: "Newsletter", detail: "Sign-up form" },
};
const allModules = Object.keys(modules) as V3HomepageModuleKey[];

export function HomepageComposer({ initial, revision: initialRevision, titles: initialTitles, live, history, timeZone, previewPath }: {
  initial: Home; revision: number; titles: Record<string, string>; live: boolean; history: HomepageRevision[]; timeZone: string; previewPath: string;
}) {
  const [home, setHome] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [titles, setTitles] = useState(initialTitles);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<{ tone: "idle" | "saving" | "saved" | "error"; text: string }>({ tone: "idle", text: "" });
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [at, setAt] = useState("");
  const [frame, setFrame] = useState({ draft: JSON.stringify(initial), at: "" });
  const draft = useMemo(() => JSON.stringify(home), [home]);
  const dirty = draft !== JSON.stringify(saved);

  useEffect(() => {
    const timer = window.setTimeout(() => setFrame({ draft, at }), 500);
    return () => window.clearTimeout(timer);
  }, [draft, at]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (patch: Partial<Home>) => { setHome((current) => ({ ...current, ...patch })); setStatus({ tone: "idle", text: "" }); };
  const remember = (item: { id: string; title: string }) => setTitles((current) => ({ ...current, [item.id]: item.title }));
  const title = (id: string) => titles[id] ?? "Story no longer published";
  const move = <T,>(list: T[], index: number, by: number) => { const next = [...list]; const [item] = next.splice(index, 1); next.splice(index + by, 0, item!); return next; };

  async function save() {
    setStatus({ tone: "saving", text: "Saving" });
    try {
      const response = await fetch("/api/v1/studio/homepage", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ home, expectedRevision: revision, note }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) { setStatus({ tone: "error", text: payload?.error?.message ?? "The homepage could not be saved." }); return; }
      setSaved(home); setRevision(payload.meta.revision); setNote("");
      setStatus({ tone: "saved", text: live ? "Saved. Readers see this arrangement now." : "Saved. Readers will see it when the V3 design is made live." });
    } catch { setStatus({ tone: "error", text: "The newsroom service could not be reached. Your changes are still on this screen." }); }
  }

  function addScheduled(item: { id: string; title: string }) {
    remember(item);
    const start = new Date(); start.setMinutes(0, 0, 0); start.setHours(start.getHours() + 1);
    change({ scheduledLeads: [...home.scheduledLeads, { id: crypto.randomUUID(), label: "", storyId: item.id, arrangement: "auto", startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 6 * 3_600_000).toISOString() }] });
  }
  const setScheduled = (id: string, patch: Partial<Home["scheduledLeads"][number]>) => change({ scheduledLeads: home.scheduledLeads.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const dateValue = (value: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;

  return (
    <div className="composer">
      <div className="composer__controls">
        <section className="desk-section">
          <header><h2>Lead story</h2></header>
          {home.leadStoryId ? (
            <ul className="desk-list"><li><strong>{title(home.leadStoryId)}</strong><button type="button" onClick={() => change({ leadStoryId: null })}>Remove</button></li></ul>
          ) : <p className="desk-none">Newest story leads. Choose one to hold the top until you remove it.</p>}
          <StoryPicker label="Choose a lead story" exclude={home.leadStoryId ? [home.leadStoryId] : []} onPick={(item) => { remember(item); change({ leadStoryId: item.id, pinnedStoryIds: home.pinnedStoryIds.filter((id) => id !== item.id) }); }} />
          <p className="composer__hint">A scheduled lead takes the top while it runs. After that, breaking news from the last 12 hours goes ahead of your choice.</p>
          <fieldset className="composer__choices">
            <legend>Shape of the top</legend>
            {arrangements.map((item) => <label key={item.value}><input type="radio" name="arrangement" checked={home.arrangement === item.value} onChange={() => change({ arrangement: item.value })} /><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}
          </fieldset>
          <label className="composer__check"><input type="checkbox" checked={home.liveTakeover} onChange={(event) => change({ liveTakeover: event.target.checked })} /><span><strong>Put live coverage first</strong><small>While the Live Desk is on air, it opens the page.</small></span></label>
        </section>

        <section className="desk-section">
          <header><h2>Beside the lead</h2><span>{home.pinnedStoryIds.length} of 4</span></header>
          {home.pinnedStoryIds.length ? <ol className="desk-list">{home.pinnedStoryIds.map((id, index) => (
            <li key={id}><strong>{title(id)}</strong><Order index={index} total={home.pinnedStoryIds.length} name={title(id)} onMove={(by) => change({ pinnedStoryIds: move(home.pinnedStoryIds, index, by) })} onRemove={() => change({ pinnedStoryIds: home.pinnedStoryIds.filter((item) => item !== id) })} /></li>
          ))}</ol> : <p className="desk-none">Filled with the newest stories.</p>}
          {home.pinnedStoryIds.length < 4 ? <StoryPicker label="Pin a story" exclude={[...home.pinnedStoryIds, ...(home.leadStoryId ? [home.leadStoryId] : [])]} onPick={(item) => { remember(item); change({ pinnedStoryIds: [...home.pinnedStoryIds, item.id] }); }} /> : null}
        </section>

        <section className="desk-section">
          <header><h2>Scheduled leads</h2></header>
          {home.scheduledLeads.length ? home.scheduledLeads.map((item) => (
            <div key={item.id} className="composer__scheduled">
              <strong>{title(item.storyId)}</strong>
              <div className="composer__pair">
                <label className="desk-field"><span>From</span><input type="datetime-local" value={toLocalDateTimeInput(item.startsAt)} onChange={(event) => { const value = dateValue(event.target.value); if (value) setScheduled(item.id, { startsAt: value }); }} /></label>
                <label className="desk-field"><span>Until</span><input type="datetime-local" value={toLocalDateTimeInput(item.endsAt)} aria-invalid={item.endsAt <= item.startsAt} onChange={(event) => { const value = dateValue(event.target.value); if (value) setScheduled(item.id, { endsAt: value }); }} /></label>
              </div>
              {Date.parse(item.endsAt) <= Date.parse(item.startsAt) ? <p className="composer__error">The end must come after the start.</p> : null}
              <div className="composer__pair">
                <label className="desk-field"><span>Label readers see</span><input value={item.label} maxLength={60} placeholder="Optional" onChange={(event) => setScheduled(item.id, { label: event.target.value })} /></label>
                <label className="desk-field"><span>Shape</span><select value={item.arrangement} onChange={(event) => setScheduled(item.id, { arrangement: event.target.value as V3LeadArrangement })}>{arrangements.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              </div>
              <div className="composer__row"><button type="button" onClick={() => setAt(toLocalDateTimeInput(item.startsAt))}>Preview at this time</button><button type="button" onClick={() => change({ scheduledLeads: home.scheduledLeads.filter((entry) => entry.id !== item.id) })}>Remove</button></div>
            </div>
          )) : <p className="desk-none">Nothing scheduled. Times use your device’s clock; readers are in {timeZone.replace("_", " ")}.</p>}
          {home.scheduledLeads.length < 12 ? <StoryPicker label="Schedule a lead" onPick={addScheduled} /> : null}
        </section>

        <section className="desk-section">
          <header><h2>Order of the page</h2></header>
          <ol className="desk-list">
            {home.modules.map((key, index) => (
              <li key={key}><strong>{modules[key].label}</strong><Order index={index} total={home.modules.length} name={modules[key].label} canRemove={home.modules.length > 1} onMove={(by) => change({ modules: move(home.modules, index, by) })} onRemove={() => change({ modules: home.modules.filter((item) => item !== key) })} /><span>{modules[key].detail}</span></li>
            ))}
          </ol>
          <div className="composer__row">{allModules.filter((key) => !home.modules.includes(key)).map((key) => <button key={key} type="button" onClick={() => change({ modules: [...home.modules, key] })}>Add {modules[key].label}</button>)}</div>
          <p className="composer__hint">A part with nothing to show is left out for readers.</p>
        </section>

        <section className="desk-section">
          <header><h2>Earlier versions</h2></header>
          {history.length ? <ul className="desk-list">{history.map((item) => (
            <li key={item.revision}><strong>{item.reason.replace(/^Homepage: /, "")}</strong><button type="button" onClick={() => change(item.home)}>Load</button><span>{item.by}, {item.at}</span></li>
          ))}</ul> : <p className="desk-none">Each save is kept here so you can go back.</p>}
        </section>
      </div>

      <div className="composer__preview">
        <div className="composer__bar">
          <div role="group" aria-label="Preview size">{(["desktop", "phone"] as const).map((value) => <button key={value} type="button" aria-pressed={width === value} onClick={() => setWidth(value)}>{value === "desktop" ? "Desktop" : "Phone"}</button>)}</div>
          <label>Preview at <input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} /></label>
          {at ? <button type="button" onClick={() => setAt("")}>Now</button> : null}
        </div>
        <PreviewFrame src={`${previewPath}?draft=${encodeURIComponent(frame.draft)}${frame.at ? `&at=${encodeURIComponent(new Date(frame.at).toISOString())}` : ""}`} width={width} />
        <div className="composer__save">
          <label className="desk-field"><span className="sr-only">What changed</span><input value={note} maxLength={200} placeholder="What changed? Optional" onChange={(event) => setNote(event.target.value)} /></label>
          <Button variant="outline" disabled={!dirty} onClick={() => change(saved)}>Undo changes</Button>
          <Button disabled={!dirty || status.tone === "saving"} onClick={() => void save()}>{status.tone === "saving" ? "Saving" : "Save homepage"}</Button>
          <p role="status" data-tone={status.tone}>{status.text || (dirty ? "You have unsaved changes." : "")}</p>
        </div>
      </div>
    </div>
  );
}

function PreviewFrame({ src, width }: { src: string; width: "desktop" | "phone" }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 900, height: 700 });
  useEffect(() => {
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  const target = width === "desktop" ? 1360 : 390;
  const scale = Math.min(1, size.width / target);
  return <div ref={setBox} className="composer__frame"><iframe title="Homepage preview" src={src} style={{ width: target, height: size.height / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (size.width - target * scale) / 2) }} /></div>;
}

function Order({ index, total, name, canRemove = true, onMove, onRemove }: { index: number; total: number; name: string; canRemove?: boolean; onMove: (by: number) => void; onRemove: () => void }) {
  return (
    <span className="composer__order">
      <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>Up</button>
      <button type="button" disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>Down</button>
      <button type="button" disabled={!canRemove} onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>
    </span>
  );
}
