"use client";

import { useEffect, useMemo, useState } from "react";
import type { GuidedOption } from "@/components/studio/guided-selectors";
import { PreviewFrame } from "@/components/studio/preview-frame";
import { OrderButtons, TitleOrder, TitlePicker } from "@/components/studio/title-picker";
import { Button } from "@/components/ui/button";
import { toLocalDateTimeInput } from "@/lib/local-datetime";
import { plusHomeModuleKinds, type PlusHomeModule, type PlusHomeModuleKind } from "@/lib/njc-plus-home-modules";

export type PlusHomeVersion = { id: string; by: string; at: string; modules: PlusHomeModule[] };
type Status = { tone: "idle" | "error"; text: string };

export function NjcPlusHomepageComposer({ initial, fingerprint: initialFingerprint, titles, history, previewPath }: {
  initial: PlusHomeModule[]; fingerprint: string; titles: GuidedOption[]; history: PlusHomeVersion[]; previewPath: string;
}) {
  const [modules, setModules] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [fingerprint, setFingerprint] = useState(initialFingerprint);
  const [status, setStatus] = useState<Status>({ tone: "idle", text: "" });
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [at, setAt] = useState("");
  const draft = useMemo(() => JSON.stringify(modules), [modules]);
  const [frame, setFrame] = useState({ draft, at: "" });
  const dirty = draft !== JSON.stringify(saved);

  useEffect(() => { const timer = window.setTimeout(() => setFrame({ draft, at }), 500); return () => window.clearTimeout(timer); }, [draft, at]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (next: PlusHomeModule[]) => { setModules(next); setStatus({ tone: "idle", text: "" }); };
  const patch = (id: string, change: Partial<PlusHomeModule>) => update(modules.map((module) => module.id === id ? { ...module, ...change } : module));
  const remove = (id: string) => update(modules.filter((module) => module.id !== id));
  const add = (moduleType: PlusHomeModuleKind) => update([...modules, { id: crypto.randomUUID(), moduleType, title: "", contentIds: [], enabled: true, startsAt: null, endsAt: null }]);
  const dial = modules.filter((module) => plusHomeModuleKinds[module.moduleType].place === "dial");
  const bands = modules.filter((module) => plusHomeModuleKinds[module.moduleType].place === "band");
  const moveBand = (id: string, by: number) => {
    const next = [...bands]; const index = next.findIndex((module) => module.id === id); const [item] = next.splice(index, 1); next.splice(index + by, 0, item!);
    update([...dial, ...next]);
  };
  const once = (kind: PlusHomeModuleKind) => ["lead", "latest", "upcoming", "continue_watching"].includes(kind) && modules.some((module) => module.moduleType === kind);

  async function save() {
    setBusy(true); setStatus({ tone: "idle", text: "" });
    try {
      const response = await fetch("/api/v1/studio/njc-plus/homepage", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ modules, expected: fingerprint }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) setStatus({ tone: "error", text: payload?.error?.message ?? "The home page could not be saved." });
      else { setSaved(modules); setFingerprint(payload.meta.fingerprint); setStatus({ tone: "idle", text: "Saved. Everyone with NJC+ access sees this arrangement now." }); }
    } catch { setStatus({ tone: "error", text: "Studio could not be reached. Your changes are still on this screen." }); }
    setBusy(false);
  }

  const part = (module: PlusHomeModule, controls?: React.ReactNode) => (
    <ModulePart key={module.id} module={module} titles={titles} controls={controls} onPatch={(change) => patch(module.id, change)} onRemove={() => remove(module.id)} onPreviewAt={setAt} />
  );

  return (
    <div className="composer">
      <div className="composer__controls">
        <section className="desk-section">
          <header><h2>The dial</h2></header>
          {dial.length ? dial.map((module) => part(module)) : <p className="desk-none">Filled automatically: live titles, then featured, then the newest.</p>}
          <div className="composer__row">
            {!once("lead") ? <button type="button" onClick={() => add("lead")}>Choose what’s on the dial</button> : null}
            {!modules.some((module) => module.moduleType === "breaking_takeover") ? <button type="button" onClick={() => add("breaking_takeover")}>Plan a takeover</button> : null}
          </div>
          <p className="composer__hint">Live titles always come first on the dial.</p>
        </section>
        <section className="desk-section">
          <header><h2>Below the dial</h2></header>
          {bands.map((module, index) => part(module, <OrderButtons index={index} total={bands.length} name={module.title || plusHomeModuleKinds[module.moduleType].label} onMove={(by) => moveBand(module.id, by)} onRemove={() => remove(module.id)} />))}
          <div className="composer__row">{(["editors_picks", "latest", "upcoming", "continue_watching"] as const).filter((kind) => !once(kind)).map((kind) => <button key={kind} type="button" onClick={() => add(kind)}>Add {plusHomeModuleKinds[kind].label.toLowerCase()}</button>)}</div>
          <p className="composer__hint">Titles you haven’t placed are grouped by format after these. A part with nothing to show is left out.</p>
        </section>
        <section className="desk-section">
          <header><h2>Earlier arrangements</h2></header>
          {history.length ? <ul className="desk-list">{history.map((version) => <li key={version.id}><strong>Before {version.at}</strong><button type="button" onClick={() => update(version.modules)}>Load</button><span>Replaced by {version.by}</span></li>)}</ul> : <p className="desk-none">Each arrangement you replace is kept here.</p>}
        </section>
      </div>
      <div className="composer__preview">
        <div className="composer__bar">
          <div role="group" aria-label="Preview size">{(["desktop", "phone"] as const).map((value) => <button key={value} type="button" aria-pressed={width === value} onClick={() => setWidth(value)}>{value === "desktop" ? "Desktop" : "Phone"}</button>)}</div>
          <label>Preview at <input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} /></label>
          {at ? <button type="button" onClick={() => setAt("")}>Now</button> : null}
        </div>
        <PreviewFrame title="NJC+ home page preview" width={width} src={`${previewPath}?draft=${encodeURIComponent(frame.draft)}${frame.at ? `&at=${encodeURIComponent(new Date(frame.at).toISOString())}` : ""}`} />
        <div className="composer__save">
          <p role="status" data-tone={status.tone}>{status.text || (dirty ? "You have unsaved changes." : "This is what testers see now.")}</p>
          <Button variant="outline" disabled={!dirty || busy} onClick={() => update(saved)}>Undo changes</Button>
          <Button disabled={!dirty || busy} onClick={() => void save()}>{busy ? "Saving" : "Save home page"}</Button>
        </div>
      </div>
    </div>
  );
}

function ModulePart({ module, titles, controls, onPatch, onRemove, onPreviewAt }: { module: PlusHomeModule; titles: GuidedOption[]; controls?: React.ReactNode; onPatch: (change: Partial<PlusHomeModule>) => void; onRemove: () => void; onPreviewAt: (value: string) => void }) {
  const kind = plusHomeModuleKinds[module.moduleType];
  const [timed, setTimed] = useState(Boolean(module.startsAt || module.endsAt));
  const time = (value: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null;
  const unpublished = module.contentIds.filter((id) => titles.find((title) => title.value === id)?.metadata?.status !== "published").length;
  return (
    <div className="composer__scheduled">
      <div className="composer__part"><strong>{kind.label}</strong>{controls ?? <span className="composer__order"><button type="button" onClick={onRemove}>Remove<span className="sr-only"> {kind.label}</span></button></span>}</div>
      <p className="composer__hint">{kind.detail}</p>
      {kind.place === "band" ? <label className="desk-field"><span>Heading</span><input value={module.title} maxLength={120} placeholder={module.moduleType === "editors_picks" ? "From the NJC+ desk" : module.moduleType === "latest" ? "New on NJC+" : kind.label} onChange={(event) => onPatch({ title: event.target.value })} /></label> : null}
      {kind.titles === "required" ? (
        <div>
          {module.contentIds.length ? <TitleOrder ids={module.contentIds} options={titles} onChange={(contentIds) => onPatch({ contentIds })} /> : null}
          {module.contentIds.length < kind.max ? <TitlePicker label="Add a title" options={titles} exclude={module.contentIds} onPick={(id) => onPatch({ contentIds: [...module.contentIds, id] })} /> : null}
          {unpublished ? <p className="composer__hint">{unpublished === 1 ? "One of these titles isn’t published, so it stays hidden until it is." : `${unpublished} of these titles aren’t published, so they stay hidden until they are.`}</p> : null}
        </div>
      ) : null}
      <div className="desk-checks">
        <label><input type="checkbox" checked={module.enabled} onChange={(event) => onPatch({ enabled: event.target.checked })} /> Showing</label>
        <label><input type="checkbox" checked={timed} onChange={(event) => { setTimed(event.target.checked); if (!event.target.checked) onPatch({ startsAt: null, endsAt: null }); }} /> Only at set times</label>
      </div>
      {timed ? (
        <>
          <div className="composer__pair">
            <label className="desk-field"><span>From</span><input type="datetime-local" value={toLocalDateTimeInput(module.startsAt)} onChange={(event) => onPatch({ startsAt: time(event.target.value) })} /></label>
            <label className="desk-field"><span>Until</span><input type="datetime-local" value={toLocalDateTimeInput(module.endsAt)} onChange={(event) => onPatch({ endsAt: time(event.target.value) })} /></label>
          </div>
          {module.startsAt && module.endsAt && module.endsAt <= module.startsAt ? <p className="composer__error">The end must come after the start.</p> : null}
          {module.startsAt ? <div className="composer__row"><button type="button" onClick={() => onPreviewAt(toLocalDateTimeInput(module.startsAt))}>Preview at this time</button></div> : null}
        </>
      ) : null}
    </div>
  );
}
