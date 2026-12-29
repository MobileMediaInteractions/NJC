"use client";

import { PublicLink } from "@/components/studio/public-link";
import { useMemo, useState } from "react";
import type { LiveCoverageEvent, LiveCoverageUpdate, LiveUpdateKind } from "@harborline/contracts";
import { Check, DateInput, Field, NoticeLine, type Notice } from "@/components/studio/desk-form";
import { Button } from "@/components/ui/button";

type StudioUpdate = LiveCoverageUpdate & { status: "draft" | "published" | "retracted"; retractedAt: string | null };
type Bundle = { event: LiveCoverageEvent; updates: StudioUpdate[] };
type Transition = "schedule" | "start" | "pause" | "resume" | "end" | "archive";
type Send = (key: string, path: string, method: string, body: unknown, done: string, open?: string) => Promise<unknown>;

const kindNames: Record<LiveUpdateKind, string> = { update: "Update", breaking: "Breaking", result: "Result or decision", quote: "Quote", context: "Background", media: "Photo or video", correction: "Correction" };
const stateNames: Record<LiveCoverageEvent["status"], string> = { draft: "Draft", scheduled: "Scheduled", live: "Live", paused: "Paused", ended: "Ended", archived: "Archived" };
const moves: Record<LiveCoverageEvent["status"], Transition[]> = { draft: ["start", "schedule", "archive"], scheduled: ["start", "archive"], live: ["pause", "end"], paused: ["resume", "end"], ended: ["archive"], archived: [] };
const moveNames: Record<Transition, string> = { schedule: "Schedule", start: "Go live", pause: "Pause", resume: "Resume", end: "End coverage", archive: "Archive" };
const moveDone: Record<Transition, string> = { schedule: "Scheduled. Readers can see it’s coming.", start: "This desk is live.", pause: "Paused. Readers can still see every update.", resume: "This desk is live again.", end: "Coverage has ended. The timeline stays public.", archive: "Archived." };
const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

export function LiveDeskManager({ initialBundles, canPublish }: { initialBundles: Bundle[]; canPublish: boolean }) {
  const [bundles, setBundles] = useState(initialBundles);
  const [selectedId, setSelectedId] = useState((initialBundles.find((bundle) => bundle.event.status === "live") ?? initialBundles[0])?.event.id ?? "");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const selected = bundles.find((bundle) => bundle.event.id === selectedId) ?? null;

  const send: Send = async (key, path, method, body, done, open) => {
    setBusy(key); setNotice(null);
    try {
      const response = await fetch(`/api/v1/studio/live${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => null) as { data?: { id?: string }; error?: { message?: string } } | null;
      if (!response.ok || !payload?.data) { setNotice({ tone: "error", text: payload?.error?.message ?? "That wasn’t saved. Nothing changed for readers." }); return null; }
      const fresh = await fetch("/api/v1/studio/live", { cache: "no-store" }).then((next) => next.ok ? next.json() as Promise<{ data: Bundle[] }> : null).catch(() => null);
      if (fresh) { setBundles(fresh.data); if (open === "new" && payload.data.id) setSelectedId(payload.data.id); setNotice({ tone: "ok", text: done }); }
      else setNotice({ tone: "error", text: `${done} This page couldn’t refresh, so reload it before making another change.` });
      return payload.data;
    } catch { setNotice({ tone: "error", text: "Studio could not be reached. Check your connection before posting again." }); return null; }
    finally { setBusy(""); }
  };

  return (
    <>
      <header className="desk-head"><div><h1>Live desk</h1><p>Minute-by-minute coverage. Every update keeps its time, author and history.</p></div><div className="desk-actions"><Button variant={creating ? "outline" : "default"} onClick={() => setCreating(!creating)}>{creating ? "Cancel" : "New live desk"}</Button></div></header>
      <NoticeLine notice={notice} />
      {creating ? <CreateDesk busy={Boolean(busy)} onCreate={async (input) => { if (await send("create", "", "POST", input, "Draft created. Only the newsroom can see it.", "new")) setCreating(false); }} /> : null}
      {bundles.length ? (
        <div className="live-desk">
          <nav className="live-desk__list" aria-label="Live desks">
            {bundles.map(({ event }) => <button key={event.id} type="button" aria-current={event.id === selectedId || undefined} onClick={() => { setSelectedId(event.id); setNotice(null); }}><strong>{event.title}</strong><span><span className={event.status === "live" ? "is-live" : undefined}>{stateNames[event.status]}</span>, {event.updateCount} {event.updateCount === 1 ? "update" : "updates"}</span></button>)}
          </nav>
          {selected ? <Desk key={selected.event.id} bundle={selected} canPublish={canPublish} busy={busy} send={send} /> : null}
        </div>
      ) : creating ? null : <p className="desk-none">There are no live desks. Open one when a story needs updates as it happens.</p>}
    </>
  );
}

function CreateDesk({ busy, onCreate }: { busy: boolean; onCreate: (input: { title: string; description: string; location: string }) => Promise<void> }) {
  const [form, setForm] = useState({ title: "", description: "", location: "" });
  const short = form.title.trim().length < 8 || form.description.trim().length < 20;
  return (
    <form className="desk-section desk-form mb-8" onSubmit={(event) => { event.preventDefault(); void onCreate(form); }}>
      <header><h2>New live desk</h2></header>
      <div className="desk-form__grid">
        <Field label="Title" hint="At least 8 characters."><input value={form.title} maxLength={180} onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
        <Field label="Place"><input value={form.location} maxLength={120} onChange={(event) => setForm({ ...form, location: event.target.value })} /></Field>
        <Field wide label="What it covers" hint="At least 20 characters. Readers see this at the top."><textarea rows={3} value={form.description} maxLength={1200} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
      </div>
      <div className="desk-actions"><Button disabled={busy || short}>{busy ? "Creating" : "Create draft"}</Button></div>
    </form>
  );
}

function Desk({ bundle, canPublish, busy, send }: { bundle: Bundle; canPublish: boolean; busy: string; send: Send }) {
  const { event } = bundle;
  const [confirming, setConfirming] = useState<Transition | null>(null);
  const [typed, setTyped] = useState("");
  const open = ["live", "paused"].includes(event.status);
  const move = async (transition: Transition) => { if (await send(transition, `/${event.id}`, "PATCH", { transition, confirmation: typed }, moveDone[transition])) { setConfirming(null); setTyped(""); } };
  return (
    <div className="min-w-0">
      <h2 className="live-desk__name">{event.title}</h2>
      <div className="live-desk__state">
        <p><span className={event.status === "live" ? "is-live" : undefined}>{stateNames[event.status]}</span>{event.scheduledAt && event.status === "scheduled" ? ` for ${time.format(new Date(event.scheduledAt))}` : ""}. <PublicLink className="underline underline-offset-4" href={`/live/${event.slug}`} target="_blank" rel="noopener noreferrer">Open the public page</PublicLink></p>
        {canPublish ? <div className="desk-actions">{moves[event.status].map((transition, index) => <Button key={transition} variant={index === 0 && transition !== "archive" && transition !== "pause" ? "default" : "outline"} disabled={Boolean(busy)} onClick={() => { if (transition === "end" || transition === "archive") { setConfirming(transition); setTyped(""); } else void move(transition); }}>{busy === transition ? "One moment" : moveNames[transition]}</Button>)}</div> : null}
      </div>
      {canPublish ? null : <p className="desk-none">You can write drafts and corrections. A producer or editor puts them live.</p>}
      {confirming ? (
        <form className="desk-notice mt-4" data-tone="error" onSubmit={(submit) => { submit.preventDefault(); void move(confirming); }}>
          <Field label={`Type the title to ${confirming === "end" ? "end this coverage" : "archive this desk"}`} hint={event.title}><input value={typed} onChange={(change) => setTyped(change.target.value)} autoFocus autoComplete="off" /></Field>
          <div className="desk-actions mt-3"><Button variant="destructive" disabled={typed.trim() !== event.title.trim() || Boolean(busy)}>{moveNames[confirming]}</Button><Button type="button" variant="outline" onClick={() => setConfirming(null)}>Keep it as it is</Button></div>
        </form>
      ) : null}
      {event.status === "archived" || event.status === "ended" ? null : <Composer event={event} open={open} canPublish={canPublish} busy={busy} send={send} />}
      <Timeline bundle={bundle} open={open} canPublish={canPublish} busy={busy} send={send} />
      <Settings event={event} canPublish={canPublish} busy={busy} send={send} />
    </div>
  );
}

const blank = { kind: "update" as LiveUpdateKind, headline: "", body: "", sourceUrl: "", sourceLabel: "", mediaUrl: "", mediaAlt: "", isPinned: false };
function Composer({ event, open, canPublish, busy, send }: { event: LiveCoverageEvent; open: boolean; canPublish: boolean; busy: string; send: Send }) {
  const [form, setForm] = useState(blank);
  const set = (change: Partial<typeof blank>) => setForm((current) => ({ ...current, ...change }));
  const ready = form.body.trim().length >= 2 && (!form.mediaUrl.trim() || form.mediaAlt.trim());
  const post = async (publish: boolean) => {
    const trimmed = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, typeof value === "string" ? value.trim() || null : value]));
    if (await send(publish ? "post" : "draft", `/${event.id}/updates`, "POST", { ...trimmed, publish }, publish ? "Posted. Readers can see it now." : "Saved as a draft.")) setForm(blank);
  };
  return (
    <form className="desk-section desk-form mt-6" onSubmit={(submit) => { submit.preventDefault(); void post(open && canPublish); }}>
      <header><h2>Write an update</h2></header>
      <div className="desk-form__grid">
        <Field label="Headline" hint="Optional."><input value={form.headline} maxLength={180} onChange={(change) => set({ headline: change.target.value })} /></Field>
        <Field label="Kind"><select value={form.kind} onChange={(change) => set({ kind: change.target.value as LiveUpdateKind })}>{Object.entries(kindNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></Field>
        <Field wide label="What happened"><textarea rows={5} value={form.body} maxLength={8000} onChange={(change) => set({ body: change.target.value })} /></Field>
      </div>
      <details className="desk-more"><summary><strong>Source and picture</strong><span>{form.sourceUrl || form.mediaUrl ? "Added" : "Optional"}</span></summary>
        <div className="desk-form__grid">
          <Field label="Source address"><input type="url" value={form.sourceUrl} placeholder="https://" onChange={(change) => set({ sourceUrl: change.target.value })} /></Field>
          <Field label="Name of the source"><input value={form.sourceLabel} maxLength={120} onChange={(change) => set({ sourceLabel: change.target.value })} /></Field>
          <Field label="Picture or video address"><input type="url" value={form.mediaUrl} placeholder="https://" onChange={(change) => set({ mediaUrl: change.target.value })} /></Field>
          <Field label="Describe it" hint={form.mediaUrl && !form.mediaAlt.trim() ? "Needed before this can be saved." : undefined}><input value={form.mediaAlt} maxLength={240} onChange={(change) => set({ mediaAlt: change.target.value })} /></Field>
        </div>
      </details>
      <div className="mt-3"><Check label="Pin above the timeline" checked={form.isPinned} onChange={(isPinned) => set({ isPinned })} /></div>
      <div className="desk-actions">
        {canPublish && open ? <Button disabled={!ready || Boolean(busy)}>{busy === "post" ? "Posting" : "Post now"}</Button> : null}
        <Button type="button" variant="outline" disabled={!ready || Boolean(busy)} onClick={() => void post(false)}>{busy === "draft" ? "Saving" : "Save as draft"}</Button>
      </div>
      {canPublish && !open ? <p className="desk-none">Go live to post. Drafts saved now will be ready.</p> : null}
    </form>
  );
}

function Timeline({ bundle, open, canPublish, busy, send }: { bundle: Bundle; open: boolean; canPublish: boolean; busy: string; send: Send }) {
  const updates = useMemo(() => [...bundle.updates].sort((a, b) => Number(b.status === "draft") - Number(a.status === "draft") || Date.parse(b.publishedAt) - Date.parse(a.publishedAt)), [bundle.updates]);
  const [editing, setEditing] = useState<{ id: string; mode: "edit" | "retract"; headline: string; body: string; reason: string } | null>(null);
  const act = (update: StudioUpdate, action: string, body: Record<string, unknown>, done: string) => send(`${action}-${update.id}`, `/${bundle.event.id}/updates/${update.id}`, "PATCH", { action, ...body }, done);
  return (
    <section className="desk-section mt-8">
      <header><h2>Timeline</h2></header>
      {updates.length ? updates.map((update) => (
        <article key={update.id} className="live-update" data-state={update.status}>
          <header><strong>{update.status === "draft" ? "Draft" : update.status === "retracted" ? "Retracted" : "Posted"}</strong><span>{kindNames[update.kind]}</span><time dateTime={update.publishedAt}>{time.format(new Date(update.publishedAt))}</time>{update.revision > 1 ? <span>Revised {update.revision - 1} {update.revision === 2 ? "time" : "times"}</span> : null}{update.isPinned ? <span>Pinned</span> : null}</header>
          {update.headline ? <h3>{update.headline}</h3> : null}
          <p>{update.body}</p>
          {editing?.id === update.id ? (
            <form onSubmit={(submit) => { submit.preventDefault(); void act(update, editing.mode, editing.mode === "edit" ? { headline: editing.headline.trim() || null, body: editing.body, reason: editing.reason } : { confirmation: "RETRACT", reason: editing.reason }, editing.mode === "edit" ? "Revision saved. The earlier wording is kept." : "Retracted. Readers see that it was withdrawn.").then((done) => { if (done) setEditing(null); }); }}>
              {editing.mode === "edit" ? <><Field label="Headline"><input value={editing.headline} maxLength={180} onChange={(change) => setEditing({ ...editing, headline: change.target.value })} /></Field><Field label="What happened"><textarea rows={5} value={editing.body} onChange={(change) => setEditing({ ...editing, body: change.target.value })} /></Field></> : null}
              <Field label={editing.mode === "edit" ? "What changed and why" : "Why it’s being withdrawn"} hint="At least 8 characters. Kept with the update’s history."><input value={editing.reason} maxLength={500} onChange={(change) => setEditing({ ...editing, reason: change.target.value })} /></Field>
              <div className="desk-actions"><Button size="sm" variant={editing.mode === "retract" ? "destructive" : "default"} disabled={Boolean(busy) || editing.reason.trim().length < 8 || editing.body.trim().length < 2}>{editing.mode === "edit" ? "Save revision" : "Retract it"}</Button><Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
            </form>
          ) : update.status === "retracted" ? null : (
            <div className="media-act">
              {update.status === "draft" && canPublish && open ? <button type="button" disabled={Boolean(busy)} onClick={() => void act(update, "publish", { reason: "Draft reviewed and approved for the public live timeline" }, "Posted. Readers can see it now.")}>Post now</button> : null}
              <button type="button" disabled={Boolean(busy)} onClick={() => setEditing({ id: update.id, mode: "edit", headline: update.headline ?? "", body: update.body, reason: "" })}>Edit</button>
              {update.status === "published" && canPublish ? <><button type="button" disabled={Boolean(busy)} onClick={() => void act(update, update.isPinned ? "unpin" : "pin", { reason: update.isPinned ? "Removed from essential updates" : "Marked as an essential update" }, update.isPinned ? "Unpinned." : "Pinned above the timeline.")}>{update.isPinned ? "Unpin" : "Pin"}</button><button type="button" className="is-final" disabled={Boolean(busy)} onClick={() => setEditing({ id: update.id, mode: "retract", headline: "", body: update.body, reason: "" })}>Retract</button></> : null}
            </div>
          )}
        </article>
      )) : <p className="desk-none">Nothing has been posted yet.</p>}
    </section>
  );
}

function Settings({ event, canPublish, busy, send }: { event: LiveCoverageEvent; canPublish: boolean; busy: string; send: Send }) {
  const [form, setForm] = useState({ title: event.title, description: event.description ?? "", location: event.location ?? "", streamUrl: event.streamUrl ?? "", heroImageUrl: event.heroImageUrl ?? "", heroImageAlt: event.heroImageAlt ?? "", scheduledAt: event.scheduledAt ?? null as string | null, isFeatured: event.isFeatured });
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));
  const short = form.title.trim().length < 8 || form.description.trim().length < 20;
  return (
    <form className="desk-section desk-form mt-8" onSubmit={(submit) => { submit.preventDefault(); void send("settings", `/${event.id}`, "PATCH", { ...form, streamUrl: form.streamUrl.trim() || null, heroImageUrl: form.heroImageUrl.trim() || null, heroImageAlt: form.heroImageAlt.trim() || null, location: form.location.trim() || null }, "Desk details saved."); }}>
      <header><h2>Desk details</h2></header>
      <div className="desk-form__grid">
        <Field label="Title"><input value={form.title} maxLength={180} onChange={(change) => set({ title: change.target.value })} /></Field>
        <Field label="Place"><input value={form.location} maxLength={120} onChange={(change) => set({ location: change.target.value })} /></Field>
        <Field wide label="What it covers"><textarea rows={3} value={form.description} maxLength={1200} onChange={(change) => set({ description: change.target.value })} /></Field>
        <Field label="Starts" hint="Your local time."><DateInput value={form.scheduledAt} onChange={(scheduledAt) => set({ scheduledAt })} /></Field>
        <Field label="Video stream address"><input type="url" placeholder="https://" value={form.streamUrl} onChange={(change) => set({ streamUrl: change.target.value })} /></Field>
        <Field label="Main picture address"><input type="url" placeholder="https://" value={form.heroImageUrl} onChange={(change) => set({ heroImageUrl: change.target.value })} /></Field>
        <Field label="Describe the picture"><input value={form.heroImageAlt} maxLength={240} onChange={(change) => set({ heroImageAlt: change.target.value })} /></Field>
      </div>
      <div className="mt-3"><Check label="Make this the lead live desk on the front page" checked={form.isFeatured} disabled={!canPublish} onChange={(isFeatured) => set({ isFeatured })} /></div>
      <div className="desk-actions"><Button variant="outline" disabled={short || Boolean(busy)}>{busy === "settings" ? "Saving" : "Save details"}</Button></div>
    </form>
  );
}
