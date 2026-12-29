"use client";

import { PublicLink } from "@/components/studio/public-link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StoryPicker } from "@/components/studio/story-picker";
import { packageSlug, type StoryPackageInput } from "@/lib/story-package-input";

type Item = StoryPackageInput["items"][number] & { title: string; hidden?: string };

export function StoryPackageEditor({ id, revision: initialRevision, initial, basePath }: { id: string | null; revision: number; initial: Omit<StoryPackageInput, "items"> & { items: Item[] }; basePath: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [ownSlug, setOwnSlug] = useState(Boolean(id));
  const [status, setStatus] = useState<{ tone: "idle" | "saving" | "saved" | "error"; text: string }>({ tone: "idle", text: "" });
  const change = (patch: Partial<typeof value>) => { setValue((current) => ({ ...current, ...patch })); setStatus({ tone: "idle", text: "" }); };
  const setItem = (index: number, patch: Partial<Item>) => change({ items: value.items.map((item, position) => position === index ? { ...item, ...patch } : item) });
  const move = (index: number, by: number) => { const items = [...value.items]; const [item] = items.splice(index, 1); items.splice(index + by, 0, item!); change({ items }); };

  async function save(next: StoryPackageInput["status"]) {
    setStatus({ tone: "saving", text: "Saving" });
    try {
      const response = await fetch(`/api/v1/studio/packages${id ? `/${id}` : ""}`, {
        method: id ? "PUT" : "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...value, status: next, items: value.items.map(({ kind, id: target, note }) => ({ kind, id: target, note })), expectedRevision: id ? revision : undefined }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) { setStatus({ tone: "error", text: payload?.error?.message ?? "The package could not be saved." }); return; }
      setRevision(payload.data.revision); setValue((current) => ({ ...current, status: next }));
      setStatus({ tone: "saved", text: next === "published" ? "Published. Readers can open it now." : next === "archived" ? "Archived. Readers no longer see it." : "Draft saved." });
      if (!id) router.replace(`${basePath}/${payload.data.id}`);
    } catch { setStatus({ tone: "error", text: "The newsroom service could not be reached. Your changes are still on this screen." }); }
  }

  return (
    <div className="desk-grid">
      <div>
        <section className="desk-section">
          <header><h2>Pieces, in reading order</h2></header>
          {value.items.length ? <ol className="desk-list">{value.items.map((item, index) => (
            <li key={`${item.kind}-${item.id}`}>
              <strong>{item.title}</strong>
              <span className="composer__order">
                <button type="button" disabled={index === 0} aria-label={`Move ${item.title} up`} onClick={() => move(index, -1)}>Up</button>
                <button type="button" disabled={index === value.items.length - 1} aria-label={`Move ${item.title} down`} onClick={() => move(index, 1)}>Down</button>
                <button type="button" aria-label={`Remove ${item.title}`} onClick={() => change({ items: value.items.filter((_, position) => position !== index) })}>Remove</button>
              </span>
              <label className="desk-field" style={{ gridColumn: "1 / -1" }}><span className="sr-only">Note about {item.title}</span><input value={item.note} maxLength={200} placeholder="Why this piece matters to the subject. Optional" onChange={(event) => setItem(index, { note: event.target.value })} /></label>
              {item.hidden ? <span>{item.hidden}</span> : null}
            </li>
          ))}</ol> : <p className="desk-none">Add the stories, videos, audio reports and live coverage that belong to one subject.</p>}
          {value.items.length < 40 ? <StoryPicker label="Add a story or live coverage" live exclude={value.items.map((item) => item.id)} onPick={(item) => change({ items: [...value.items, { ...item, note: "" }] })} /> : null}
        </section>
      </div>
      <aside>
        <section className="desk-section" style={{ display: "grid", gap: "1rem" }}>
          <header><h2>Details</h2></header>
          <label className="desk-field"><span>Name</span><input value={value.title} maxLength={120} onChange={(event) => change({ title: event.target.value, ...(ownSlug ? {} : { slug: packageSlug(event.target.value) }) })} /></label>
          <label className="desk-field"><span>Summary</span><textarea rows={4} maxLength={400} value={value.summary} onChange={(event) => change({ summary: event.target.value })} /></label>
          <label className="desk-field"><span>Address</span><input value={value.slug} maxLength={90} onChange={(event) => { setOwnSlug(true); change({ slug: event.target.value }); }} /><small>thejerseycourier.com/topics/{value.slug || "name"}</small></label>
          <div className="desk-actions">
            <Button disabled={status.tone === "saving"} onClick={() => void save("published")}>{value.status === "published" ? "Update package" : "Publish package"}</Button>
            {value.status !== "published" ? <Button variant="outline" disabled={status.tone === "saving"} onClick={() => void save("draft")}>Save draft</Button> : null}
            {id && value.status !== "archived" ? <Button variant="outline" disabled={status.tone === "saving"} onClick={() => void save("archived")}>Archive</Button> : null}
          </div>
          <p role="status" className={status.tone === "error" ? "composer__error" : "composer__hint"}>{status.text}</p>
          {id && value.status === "published" ? <PublicLink className="font-semibold underline" href={`/topics/${value.slug}`} target="_blank" rel="noopener noreferrer">Open the public page</PublicLink> : null}
        </section>
      </aside>
    </div>
  );
}
