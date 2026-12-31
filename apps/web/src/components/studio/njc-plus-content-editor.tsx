"use client";

import { interactiveIds, interactiveNames, isInteractiveId } from "@/lib/interactive/registry";
import { introSlotForKind, introSlotNames } from "@/lib/njc-plus-intros";
import type { PlatformIntroPresentation } from "@harborline/media-player";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Check, Choice, DateInput, Field, NumberInput } from "@/components/studio/desk-form";
import { EditableList } from "@/components/studio/editable-list";
import { GuidedEntityMultiPicker, GuidedEntityPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import { NjcPlusPreviewManager } from "@/components/studio/njc-plus-preview-manager";
import { NjcPlusTimelineEditor } from "@/components/studio/njc-plus-timeline-editor";
import { StoryPicker } from "@/components/studio/story-picker";
import { TitleExtras } from "@/components/studio/title-extras";
import { TitleOrder, TitlePicker } from "@/components/studio/title-picker";
import { Button } from "@/components/ui/button";
import { premiumContainerKinds, premiumContentInput, premiumExtraNames, premiumExtraTypes, premiumKindFormat, premiumPaywallPolicies, premiumPublishProblems, premiumStatusLabel, type PremiumContentRecord } from "@/lib/njc-plus-contract";
import { plusKindName } from "@/lib/njc-plus-item";
import type { NjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";

type Form = z.output<typeof premiumContentInput> & { presentation: NonNullable<z.output<typeof premiumContentInput>["presentation"]>; announced: boolean };
type Look = Form["presentation"];
type Status = Form["status"];
export type TitleChild = { id: string; title: string; kind: string; season: number | null; episode: number | null; status: string; extraType?: string | null };
export type TitleVersion = { version: number; note: string; by: string; at: string; record: unknown };
export type TitleStart = { parentId: string; kind: Form["kind"]; seasonNumber: number | null; episodeNumber: number | null };

const kindGroups: Array<[string, Form["kind"][]]> = [
  ["Watch", ["film", "documentary", "episode", "video", "clip", "live", "investigation", "breaking"]],
  ["Listen", ["podcast_episode", "audio"]],
  ["Play", ["interactive"]],
  ["Read", ["article", "story"]],
  ["Holds other titles", ["show", "series", "miniseries", "podcast", "collection", "topic"]],
];
const policyNames: Record<Form["paywallPolicy"], string> = {
  free: "Anyone inside NJC+", registration: "Anyone signed in", njc_plus: "NJC+ members", specific_tier: "Members of chosen tiers", direct_payment: "People who buy it",
  access_credits: "People who redeem credits", money_or_credits: "People who pay or redeem credits", rental: "People who rent it", promotion: "People with a promotion",
};
const fieldNames: Record<string, string> = {
  title: "Title", slug: "Address", summary: "Summary", body: "Text", mediaUrl: "Video or audio", imageAlt: "Picture description", availableFrom: "Release date", scheduledAt: "Publish time", availableUntil: "Last day available",
  presentation: "Artwork, trailer or credits", captionsUrl: "Captions", socialImageUrl: "Sharing picture", authors: "Authors", speakers: "Hosts and guests", rentalHours: "Rental length", previewSeconds: "Free preview",
};
const blank: Form = { ...premiumContentInput.parse({ kind: "film", slug: "new", title: "New title" }), slug: "", title: "", presentation: emptyLook(), announced: false };

export function NjcPlusContentEditor({ initial, start, canPublish, canArchive, options, platformIntro, episodes = [], companions = [], history = [], storyTitles = {} }: {
  initial?: PremiumContentRecord; start?: TitleStart; canPublish: boolean; canArchive: boolean; options: NjcPlusEditorOptions; platformIntro?: PlatformIntroPresentation | null;
  episodes?: TitleChild[]; companions?: Array<{ id: string; title: string; detail: string }>; history?: TitleVersion[]; storyTitles?: Record<string, string>;
}) {
  const router = useRouter();
  const draftKey = `njc-plus-title-${initial?.id ?? "new"}`;
  const [opened] = useState<Form>(() => initial ? fromRecord(initial) : { ...blank, ...start });
  const [form, setForm] = useState(opened);
  const [saved, setSaved] = useState(opened);
  const [revision, setRevision] = useState(initial?.revision);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string; items?: string[] } | null>(null);
  const [recovery, setRecovery] = useState<Form | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [stories, setStories] = useState(storyTitles);
  const [dated, setDated] = useState(Boolean(opened.availableFrom));
  const [opening] = useState(() => Date.now());
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  useEffect(() => {
    // Offered rather than applied, so an old local copy never replaces newer work silently.
    const timer = window.setTimeout(() => {
      try {
        const stored = JSON.parse(localStorage.getItem(draftKey) ?? "null") as { form: Form; revision?: number } | null;
        if (stored && stored.revision === initial?.revision && JSON.stringify(stored.form) !== JSON.stringify(opened)) setRecovery(stored.form);
      } catch { /* An unreadable local copy is ignored. */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey, initial?.revision, opened]);
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => { try { localStorage.setItem(draftKey, JSON.stringify({ form, revision })); } catch { /* Storage can be full or blocked. */ } }, 800);
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { window.clearTimeout(timer); window.removeEventListener("beforeunload", warn); };
  }, [dirty, draftKey, form, revision]);

  const patch = (change: Partial<Form>) => { setForm((current) => ({ ...current, ...change })); setMessage(null); };
  const look = (change: Partial<Look>) => patch({ presentation: { ...form.presentation, ...change } });
  const container = (premiumContainerKinds as readonly string[]).includes(form.kind);
  const gathers = form.kind === "collection" || form.kind === "topic";
  const format = premiumKindFormat(form.kind);
  const locked = !canPublish && (Boolean(initial && !["draft", "review"].includes(initial.status)) || Boolean(initial?.announced));
  const problems = useMemo(() => premiumPublishProblems(form).map((problem) => problem.message), [form]);
  const upcoming = form.status !== "published" || Boolean(form.availableFrom && Date.parse(form.availableFrom) > opening);
  const release = !form.announced ? "ready" : dated || form.availableFrom ? "dated" : "soon";
  const images = options.images.filter((asset) => asset.metadata?.visibility === "public");
  const videos = options.media.filter((asset) => asset.metadata?.visibility === "public" && String(asset.metadata?.mimeType).startsWith("video/"));

  async function save(status: Status = form.status, change: Partial<Form> = {}) {
    const next = { ...form, ...change, status };
    if (status === "published") next.scheduledAt = null;
    setBusy(true); setMessage(null);
    try {
      const response = await fetch(initial ? `/api/v1/studio/njc-plus/content/${initial.id}` : "/api/v1/studio/njc-plus/content", { method: initial ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(initial ? { ...next, expectedRevision: revision } : next) });
      const payload = await response.json().catch(() => null) as { data?: PremiumContentRecord; error?: { message?: string; details?: { fieldErrors?: Record<string, string[]> } } } | null;
      if (!response.ok || !payload?.data) {
        const items = Object.entries(payload?.error?.details?.fieldErrors ?? {}).map(([field, errors]) => `${fieldNames[field] ?? field}: ${errors[0]}`);
        setMessage({ tone: "error", text: items.length ? "This title wasn’t saved. Fix these first:" : payload?.error?.message ?? "This title could not be saved.", items });
        return;
      }
      setForm(next); setSaved(next); setScheduling(false); setRecovery(null);
      setRevision(payload.data.revision);
      try { localStorage.removeItem(draftKey); } catch { /* Nothing stored. */ }
      setMessage({ tone: "ok", text: next.announced && !["published", "scheduled"].includes(status) && status === form.status ? "Saved. It’s on NJC+ as coming soon." : status === form.status ? "Saved." : status === "published" ? "Published." : status === "scheduled" ? "Scheduled." : `Saved. Now ${premiumStatusLabel(status).toLowerCase()}.` });
      if (!initial) router.replace(`/studio/njc-plus/content/${payload.data.id}`);
      router.refresh();
    } catch { setMessage({ tone: "error", text: "Studio could not be reached. Your changes are kept in this browser." }); }
    finally { setBusy(false); }
  }
  async function archive() {
    if (!initial || !window.confirm(`Archive “${form.title}”? It leaves NJC+ straight away. You can bring it back from the library.`)) return;
    setBusy(true);
    const response = await fetch(`/api/v1/studio/njc-plus/content/${initial.id}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) { router.push("/studio/njc-plus/content"); router.refresh(); return; }
    setMessage({ tone: "error", text: "This title could not be archived." }); setBusy(false);
  }

  const parts: Array<[string, string]> = [
    ["basics", "Title"], ...(container && !gathers ? [["episodes", "Episodes"] as [string, string]] : []), ...(gathers ? [["contents", "Titles inside"] as [string, string]] : []),
    ...(format === "interactive" ? [["game", "Game"] as [string, string]] : []), ...(!container && (format === "video" || format === "audio") ? [["media", "Media"] as [string, string]] : []), ["artwork", "Artwork"], ["trailer", form.kind === "clip" ? "Kind of extra" : "Trailers and more"], ["text", "Text"], ["credits", "Credits"], ["connections", "Connections"],
    ["release", "Release"], ["access", "Access"], ["finding", "Finding it"], ...(initial ? [["history", "History"] as [string, string]] : []), ...(initial && canPublish && format === "video" && !container ? [["courier-cut", "Courier Cut"] as [string, string]] : []),
  ];

  return (
    <div className="title-editor">
      <nav className="title-editor__index" aria-label="Parts of this title"><ul>{parts.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul></nav>

      <fieldset className="title-editor__main" disabled={locked || busy}>
        <legend className="sr-only">Title details</legend>
        {locked ? <p className="desk-notice">This title is {premiumStatusLabel(initial!.status).toLowerCase()}, so only someone who can publish can change it.</p> : null}
        {recovery ? <p className="desk-notice">This browser has changes to this title that were never saved. <span className="composer__row"><button type="button" onClick={() => { setForm(recovery); setRecovery(null); }}>Bring them back</button><button type="button" onClick={() => { localStorage.removeItem(draftKey); setRecovery(null); }}>Discard them</button></span></p> : null}

        <Part id="basics" title="Title">
          <Field label="Name" wide><input value={form.title} maxLength={240} onChange={(event) => patch({ title: event.target.value, ...(!initial && (!form.slug || form.slug === slugify(form.title)) ? { slug: slugify(event.target.value) } : {}) })} /></Field>
          <Field label="Format"><select value={form.kind} onChange={(event) => patch({ kind: event.target.value as Form["kind"] })}>{kindGroups.map(([group, kinds]) => <optgroup key={group} label={group}>{kinds.map((kind) => <option key={kind} value={kind}>{plusKindName(kind)}</option>)}</optgroup>)}</select></Field>
          <Field label="Address" hint={`/plus/${form.slug || "…"}`}><input value={form.slug} maxLength={180} spellCheck={false} onChange={(event) => patch({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-") })} onBlur={() => patch({ slug: slugify(form.slug) })} /></Field>
          <Field label="Summary" hint={`${form.summary.length} of 600 characters`} wide><textarea rows={3} maxLength={600} value={form.summary} onChange={(event) => patch({ summary: event.target.value })} /></Field>
          <div className="desk-checks is-wide">
            <Check label="NJC+ original" checked={form.isOriginal} onChange={(isOriginal) => patch({ isOriginal })} />
            <Check label="Live now" checked={form.isLive} onChange={(isLive) => patch({ isLive })} />
            <Check label="Breaking coverage" checked={form.isBreaking} onChange={(isBreaking) => patch({ isBreaking })} />
              {form.isOriginal ? <Check label="Special report" checked={form.presentation.specialReport} onChange={(specialReport) => look({ specialReport })} /> : null}
          </div>
          {!container ? (
            <>
              <div className="desk-field is-wide"><span>Belongs to</span><GuidedEntityPicker label={form.kind === "clip" ? "Title it promotes" : "Show, series or podcast"} value={form.parentId ?? null} options={options.content.filter((option) => form.kind === "clip" ? option.metadata?.kind !== "clip" : (premiumContainerKinds as readonly unknown[]).includes(option.metadata?.kind))} onChange={(parentId) => patch({ parentId })} placeholder="Stands on its own" /></div>
              {form.parentId && form.kind !== "clip" ? <><Field label="Season"><NumberInput value={form.seasonNumber ?? null} onChange={(seasonNumber) => patch({ seasonNumber })} /></Field><Field label="Episode"><NumberInput value={form.episodeNumber ?? null} onChange={(episodeNumber) => patch({ episodeNumber })} /></Field></> : null}
            </>
          ) : null}
        </Part>

        {container && !gathers ? <Episodes id={initial?.id} kind={form.kind} episodes={episodes} /> : null}
        {gathers ? (
          <Part id="contents" title="Titles inside" plain>
            {form.relatedIds.length ? <TitleOrder ids={form.relatedIds} options={options.content} onChange={(relatedIds) => patch({ relatedIds })} /> : <p className="desk-none">Add the titles this collection brings together.</p>}
            <TitlePicker label="Add a title" options={options.content} exclude={form.relatedIds} onPick={(id) => patch({ relatedIds: [...form.relatedIds, id] })} />
          </Part>
        ) : null}

        {format === "interactive" ? (
          <Part id="game" title="Game">
            <Field label="Game this page opens" hint="Games are built outside Studio and added by a developer."><select value={form.presentation.experienceId ?? ""} onChange={(event) => look({ experienceId: isInteractiveId(event.target.value) ? event.target.value : null })}><option value="">Not chosen yet</option>{interactiveIds.map((id) => <option key={id} value={id}>{interactiveNames[id]}</option>)}</select></Field>
            <Field label="Usual length in minutes"><NumberInput value={form.durationMs ? Math.round(form.durationMs / 60_000) : null} onChange={(minutes) => patch({ durationMs: minutes === null ? null : Math.round(minutes * 60_000) })} /></Field>
          </Part>
        ) : null}

        {!container && (format === "video" || format === "audio") ? (
          <Part id="media" title="Media">
            <div className="desk-field is-wide"><span>{format === "audio" ? "Audio" : "Video"} file</span><GuidedEntityPicker label="Media file" value={form.mediaAssetId ?? null} options={options.media.map((asset) => asset.metadata?.visibility === "public" ? asset : { ...asset, description: `${asset.description}, private` })} placeholder="Choose from the media library" onChange={(mediaAssetId) => { const asset = options.media.find((item) => item.value === mediaAssetId); patch({ mediaAssetId, mediaUrl: text(asset?.metadata?.url), mediaMimeType: text(asset?.metadata?.mimeType), durationMs: typeof asset?.metadata?.durationMs === "number" ? asset.metadata.durationMs : form.durationMs }); }} /><small>Upload files in the <Link href="/studio/media" target="_blank">media library</Link>. {form.mediaUrl && !form.mediaAssetId ? "This title uses a file from outside the library." : ""}</small></div>
            <Field label="Length in minutes"><NumberInput step="any" value={form.durationMs ? Math.round(form.durationMs / 600) / 100 : null} onChange={(minutes) => patch({ durationMs: minutes === null ? null : Math.round(minutes * 60_000) })} /></Field>
            <Field label="Captions file address"><input type="url" value={form.captionsUrl ?? ""} placeholder="https://" onChange={(event) => patch({ captionsUrl: event.target.value || null })} /></Field>
            <Field label="Transcript" hint="Leave a blank line between paragraphs." wide><textarea rows={8} value={form.transcript ?? ""} onChange={(event) => patch({ transcript: event.target.value || null })} /></Field>
            <div className="desk-checks is-wide">
              <Check label="Has audio description" checked={form.presentation.audioDescription} onChange={(audioDescription) => look({ audioDescription })} />
              <Check label="Has sign language" checked={form.presentation.signLanguage} onChange={(signLanguage) => look({ signLanguage })} />
              {form.isOriginal ? <Check label={`Open with the ${introSlotNames[introSlotForKind(form.kind, form.presentation.specialReport || form.isBreaking)].name} intro${platformIntro ? "" : ", once one is active"}`} checked={form.globalIntroEnabled} onChange={(globalIntroEnabled) => patch({ globalIntroEnabled })} /> : null}
            </div>
            {initial && format === "video" ? <div className="is-wide"><h3>Chapters and markers</h3><p className="composer__hint">Chapters appear in the player. Marking the intro, recap and credits lets viewers skip them.</p><NjcPlusTimelineEditor contentId={initial.id} mediaUrl={form.mediaUrl ?? null} durationMs={form.durationMs ?? null} inheritedIntro={form.isOriginal && form.globalIntroEnabled && platformIntro ? platformIntro : null} /></div> : null}
          </Part>
        ) : null}

        <Part id="artwork" title="Artwork">
          <ArtField label="Main picture" hint="Wide. Used wherever this title is listed." options={images} url={form.imageUrl ?? null} alt={form.imageAlt ?? ""} onPick={(url, asset) => patch({ imageUrl: url, imageAssetId: asset?.value ?? null, imageAlt: url ? form.imageAlt || text(asset?.metadata?.altText) : null })} onAlt={(imageAlt) => patch({ imageAlt })} />
          <ArtField label="Backdrop" hint="Fills the top of the title’s page. The main picture is used if this is empty." options={images} url={form.presentation.backdropUrl} alt={form.presentation.backdropAlt ?? ""} onPick={(backdropUrl, asset) => look({ backdropUrl, backdropAlt: backdropUrl ? form.presentation.backdropAlt || text(asset?.metadata?.altText) : null })} onAlt={(backdropAlt) => look({ backdropAlt })} />
          <ArtField label="Title artwork" hint="The name drawn as artwork, on a transparent background. Replaces the plain name." options={images} url={form.presentation.titleLogoUrl} alt={form.presentation.titleLogoAlt ?? ""} altLabel="Words in the artwork" onPick={(titleLogoUrl) => look({ titleLogoUrl, titleLogoAlt: titleLogoUrl ? form.presentation.titleLogoAlt || form.title : null })} onAlt={(titleLogoAlt) => look({ titleLogoAlt })} />
          <ArtField label="Poster" hint="Upright, for TV and app shelves." options={images} url={form.presentation.posterUrl} alt={form.presentation.posterAlt ?? ""} onPick={(posterUrl, asset) => look({ posterUrl, posterAlt: posterUrl ? form.presentation.posterAlt || text(asset?.metadata?.altText) : null })} onAlt={(posterAlt) => look({ posterAlt })} />
        </Part>

        <Part id="trailer" title={form.kind === "clip" ? "Kind of extra" : "Trailers and more"}>
          {form.kind === "clip" ? <Field label="What it is" hint="Trailers and teasers are listed first on the title’s page. Everything else is under More."><select value={form.presentation.extraType ?? ""} onChange={(event) => look({ extraType: (event.target.value || null) as Look["extraType"] })}><option value="">Extra</option>{premiumExtraTypes.map((type) => <option key={type} value={type}>{premiumExtraNames[type]}</option>)}</select></Field> : <>
          <div className="desk-field is-wide"><span>Main trailer</span><UrlAssetPicker label="Trailer" options={videos} url={form.presentation.trailerUrl} placeholder="No trailer" onPick={(trailerUrl) => look({ trailerUrl, ...(trailerUrl ? {} : { trailerPosterUrl: null, trailerCaptionsUrl: null }) })} /><small>Plays from the button at the top of the page. Left empty, the newest trailer below is used. Anyone who can open the page can play trailers, even without access to the title.</small></div>
          {form.presentation.trailerUrl ? <><div className="desk-field"><span>Picture before it plays</span><UrlAssetPicker label="Trailer picture" options={images} url={form.presentation.trailerPosterUrl} placeholder="Use the backdrop" onPick={(trailerPosterUrl) => look({ trailerPosterUrl })} /></div><Field label="Captions file address"><input type="url" value={form.presentation.trailerCaptionsUrl ?? ""} placeholder="https://" onChange={(event) => look({ trailerCaptionsUrl: event.target.value || null })} /></Field></> : null}
          <div className="desk-field is-wide"><span>Preview on hover</span><UrlAssetPicker label="Preview on hover" options={videos} url={form.presentation.previewUrl} placeholder="Use the trailer" onPick={(previewUrl) => look({ previewUrl })} /><small>Plays silently in the title’s box after someone rests on it for a second. A clip of about 10 seconds and a few megabytes is best. YouTube trailers can’t be used here.</small></div>
          {!["collection", "topic"].includes(form.kind) ? <div className="is-wide"><TitleExtras parent={initial ? { id: initial.id, slug: saved.slug, title: saved.title, imageUrl: saved.imageUrl ?? null, imageAlt: saved.imageAlt ?? null } : undefined} canPublish={canPublish} extras={episodes.filter((item) => item.kind === "clip").map((item) => ({ id: item.id, title: item.title, status: item.status, type: item.extraType ?? null }))} /></div> : null}
          </>}
        </Part>

        <Part id="text" title={format === "article" ? "Story" : "About"}>
          <Field label={format === "article" ? "Story text" : "Longer description"} hint="Leave a blank line between paragraphs." wide><BodyInput value={form.body} rows={format === "article" ? 22 : 7} onChange={(body) => patch({ body })} /></Field>
          <Field label="Language"><input value={form.presentation.language ?? ""} maxLength={80} placeholder="English" onChange={(event) => look({ language: event.target.value || null })} /></Field>
          <Field label="Content notes" hint="Flashing lights, strong language and similar."><input value={form.presentation.contentNotes ?? ""} maxLength={300} onChange={(event) => look({ contentNotes: event.target.value || null })} /></Field>
        </Part>

        <Part id="credits" title="Credits" plain>
          <PeopleRows label="credit" rolePlaceholder="Directed by" people={form.presentation.credits} onChange={(credits) => look({ credits: credits.map((person) => ({ name: person.name, role: person.role ?? "" })) })} />
          <h3>Authors</h3><PeopleRows label="author" rolePlaceholder="Reporter" people={form.authors} onChange={(authors) => patch({ authors })} />
          <h3>Hosts and guests</h3><PeopleRows label="host or guest" rolePlaceholder="Host" people={form.speakers} onChange={(speakers) => patch({ speakers })} />
        </Part>

        <Part id="connections" title="Connections" plain>
          {form.kind !== "clip" ? <><h3>Companion to</h3><p className="desk-none">The film, series or reporting this goes with, such as the film a soundtrack is from. Each page links to the other.</p>
            {form.presentation.companionToIds.length ? <TitleOrder ids={form.presentation.companionToIds} options={options.content} onChange={(companionToIds) => look({ companionToIds })} /> : null}
            <TitlePicker label="Choose what this goes with" options={options.content} exclude={form.presentation.companionToIds} onPick={(id) => look({ companionToIds: [...form.presentation.companionToIds, id] })} /></> : null}
          {companions.length ? <><h3>Companion pieces</h3><ol className="desk-list">{companions.map((piece) => <li key={piece.id}><strong><Link href={`/studio/njc-plus/content/${piece.id}`}>{piece.title}</Link></strong><span>{piece.detail}</span></li>)}</ol></> : null}
          {!gathers ? <><h3>Related titles</h3>{form.relatedIds.length ? <TitleOrder ids={form.relatedIds} options={options.content} onChange={(relatedIds) => patch({ relatedIds })} /> : null}<TitlePicker label="Add a related title" options={options.content} exclude={form.relatedIds} onPick={(id) => patch({ relatedIds: [...form.relatedIds, id] })} /></> : null}
          <h3>Courier reporting</h3>
          {form.presentation.storyIds.length ? <TitleOrder ids={form.presentation.storyIds} options={Object.entries(stories).map(([value, label]) => ({ value, label }))} onChange={(storyIds) => look({ storyIds })} /> : null}
          <StoryPicker label="Add a published story" exclude={form.presentation.storyIds} onPick={(story) => { setStories((current) => ({ ...current, [story.id]: story.title })); look({ storyIds: [...form.presentation.storyIds, story.id] }); }} />
        </Part>

        <Part id="release" title="Release">
          <fieldset className="title-editor__release is-wide" disabled={!canPublish}>
            <legend>When it comes out</legend>
            <div className="composer__choices"><Choice name="release" value={release} onChange={(value) => { setDated(value === "dated"); patch({ announced: value !== "ready", ...(value === "soon" ? { availableFrom: null } : {}) }); }} options={[
              { value: "ready", label: "As soon as it’s published", detail: "Nothing is shown until then." },
              { value: "soon", label: "Coming soon, no date yet", detail: "Its page opens now with the trailer, extras, artwork and description. The title itself doesn’t need to be ready." },
              { value: "dated", label: "Coming soon, with a date and time", detail: "The same page, showing when it arrives. Publish the finished title any time before then and it opens by itself at that moment." },
            ]} /></div>
          </fieldset>
          {release !== "soon" ? <Field label={release === "dated" ? "Release date and time" : "Available from"} hint={release === "dated" ? "In your computer’s time. Viewers see New Jersey time." : "Optional. Hidden until then, even once published."}><DateInput value={form.availableFrom} onChange={(availableFrom) => patch({ availableFrom })} /></Field>
            : <Field label="Wording instead of a date" hint="Left empty, it says Coming soon."><input value={form.presentation.releaseNote ?? ""} maxLength={120} placeholder="Arrives this spring" onChange={(event) => look({ releaseNote: event.target.value || null })} /></Field>}
          <Field label="Available until" hint="Leaves NJC+ at this time."><DateInput value={form.availableUntil} onChange={(availableUntil) => patch({ availableUntil })} /></Field>
        </Part>

        <Part id="access" title="Access">
          <Field label="Who can open it"><select value={form.paywallPolicy} onChange={(event) => patch({ paywallPolicy: event.target.value as Form["paywallPolicy"] })}>{premiumPaywallPolicies.map((policy) => <option key={policy} value={policy}>{policyNames[policy]}</option>)}</select></Field>
          {format === "interactive" && form.paywallPolicy === "njc_plus" ? <Field label="Members only until" hint="After this, anyone signed in can play. Leave empty to keep it for members."><DateInput value={form.presentation.exclusiveUntil} onChange={(exclusiveUntil) => look({ exclusiveUntil: exclusiveUntil ?? null })} /></Field> : null}
          {format === "interactive" ? <Field label="Free for everyone from" hint="In the game store, anyone signed in can add the game and play between these two times. Fill in both."><DateInput value={form.presentation.freeFrom} onChange={(freeFrom) => look({ freeFrom: freeFrom ?? null })} /></Field> : null}
          {format === "interactive" ? <Field label="Free for everyone until" hint="The store counts down to this moment. After it, the game needs NJC+."><DateInput value={form.presentation.freeUntil} onChange={(freeUntil) => look({ freeUntil: freeUntil ?? null })} /></Field> : null}
          {form.paywallPolicy === "rental" ? <Field label="Rental length in hours"><NumberInput value={form.rentalHours ?? null} onChange={(rentalHours) => patch({ rentalHours })} /></Field> : null}
          {form.paywallPolicy === "specific_tier" ? <div className="desk-field is-wide"><span>Tiers</span><GuidedEntityMultiPicker label="Tiers" values={form.requiredTierIds} options={options.tiers} onChange={(requiredTierIds) => patch({ requiredTierIds })} placeholder="Choose tiers" /></div> : null}
          <div className="desk-checks is-wide"><Check label="Allow comments" checked={form.commentsEnabled} onChange={(commentsEnabled) => patch({ commentsEnabled })} /></div>
        </Part>

        <Part id="finding" title="Finding it">
          <div className="desk-field"><span>Subjects</span><EditableList values={form.categories} onChange={(categories) => patch({ categories })} placeholder="Add a subject" /></div>
          <div className="desk-field"><span>Search words</span><EditableList values={form.tags} onChange={(tags) => patch({ tags })} placeholder="Add a word" /></div>
          <Field label="Name in search results"><input value={form.seoTitle ?? ""} maxLength={180} placeholder={form.title} onChange={(event) => patch({ seoTitle: event.target.value || null })} /></Field>
          <div className="desk-field"><span>Picture when shared</span><UrlAssetPicker label="Sharing picture" options={images} url={form.socialImageUrl ?? null} placeholder="Use the backdrop" onPick={(socialImageUrl) => patch({ socialImageUrl })} /></div>
          <Field label="Description in search results" wide><textarea rows={2} maxLength={320} value={form.seoDescription ?? ""} placeholder={form.summary} onChange={(event) => patch({ seoDescription: event.target.value || null })} /></Field>
          <div className="desk-checks is-wide"><Check label="Feature it across NJC+" checked={form.isFeatured} onChange={(isFeatured) => patch({ isFeatured })} /><Check label="Keep it out of search engines" checked={form.noIndex} onChange={(noIndex) => patch({ noIndex })} /></div>
        </Part>
      </fieldset>

      {initial ? (
        <div className="title-editor__after">
          <section className="desk-section" id="history">
            <header><h2>History</h2></header>
            {history.length ? <ul className="desk-list">{history.map((version) => <li key={version.version}><strong>{version.note}</strong>{locked ? null : <button type="button" onClick={() => { const earlier = parseRecord(version.record); if (earlier) { patch({ ...earlier, status: form.status, slug: form.slug }); setMessage({ tone: "ok", text: `Version ${version.version} is loaded. Save to keep it.` }); } else setMessage({ tone: "error", text: "That version is too old to load here." }); }}>Load<span className="sr-only"> version {version.version}</span></button>}<span>{version.by}, {version.at}</span></li>)}</ul> : <p className="desk-none">Each save is kept here.</p>}
          </section>
          {canPublish && format === "video" && !container ? <NjcPlusPreviewManager contentId={initial.id} /> : null}
        </div>
      ) : null}

      <aside className="title-editor__side" aria-label="Status and saving">
        <p className="title-editor__status"><strong>{premiumStatusLabel(form.status)}</strong>{form.status === "scheduled" && form.scheduledAt ? <span suppressHydrationWarning>{when(form.scheduledAt)}</span> : saved.announced && initial && upcoming ? <span>On NJC+ as coming soon</span> : null}</p>
        <Button disabled={busy || locked || form.title.trim().length < 3 || form.slug.length < 2 || (!dirty && Boolean(initial))} onClick={() => void save()}>{busy ? "Saving" : initial ? "Save changes" : "Create title"}</Button>
        {initial && !locked ? (
          <div className="title-editor__moves">
            {form.status === "draft" ? <Button variant="outline" disabled={busy} onClick={() => void save("review")}>Send for review</Button> : null}
            {canPublish && form.status === "review" ? <Button variant="outline" disabled={busy} onClick={() => void save("approved")}>Approve</Button> : null}
            {canPublish && !["published", "archived"].includes(form.status) ? <Button variant="outline" disabled={busy || problems.length > 0} onClick={() => void save("published")}>Publish now</Button> : null}
            {canPublish && !["published", "archived"].includes(form.status) && !scheduling ? <Button variant="outline" disabled={busy || problems.length > 0} onClick={() => setScheduling(true)}>{form.status === "scheduled" ? "Change the time" : "Schedule"}</Button> : null}
            {scheduling ? <div className="desk-field"><label htmlFor="publish-at">Publish at</label><DateInput id="publish-at" value={form.scheduledAt} onChange={(scheduledAt) => patch({ scheduledAt })} /><small>Due titles go out when the schedule next runs, which can be a few hours later.</small><Button disabled={busy || !form.scheduledAt} onClick={() => { if (Date.parse(form.scheduledAt!) <= Date.now()) setMessage({ tone: "error", text: "Choose a time that hasn’t passed, or publish now." }); else void save("scheduled"); }}>Set the time</Button></div> : null}
            {canPublish && form.status === "scheduled" ? <Button variant="outline" disabled={busy} onClick={() => void save("approved", { scheduledAt: null })}>Cancel the schedule</Button> : null}
            {canPublish && form.status === "published" ? <Button variant="outline" disabled={busy} onClick={() => void save("unpublished")}>Take down</Button> : null}
            {["review", "archived", "unpublished", "approved"].includes(form.status) && (canPublish || form.status === "review") ? <Button variant="outline" disabled={busy} onClick={() => void save("draft")}>Return to draft</Button> : null}
          </div>
        ) : null}
        {message ? <div className="desk-notice" data-tone={message.tone} role={message.tone === "error" ? "alert" : "status"}><p>{message.text}</p>{message.items?.length ? <ul>{message.items.map((item) => <li key={item}>{item}</li>)}</ul> : null}</div> : <p className="composer__hint" role="status">{dirty ? "You have unsaved changes. This browser keeps a copy." : ""}</p>}
        {problems.length && form.status !== "archived" ? <div><h3>{form.announced ? "Before the title itself can be watched" : "Before it can go out"}</h3><ul className="title-editor__todo">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul></div> : null}
        {initial ? <div className="composer__row"><a href={`/plus/${saved.slug}?preview=studio`} target="_blank" rel="noreferrer">Open the saved page</a>{canArchive && form.status !== "archived" ? <button type="button" disabled={busy} onClick={() => void archive()}>Archive</button> : null}</div> : null}
      </aside>
    </div>
  );
}

function Episodes({ id, kind, episodes }: { id?: string; kind: Form["kind"]; episodes: TitleChild[] }) {
  const child = kind === "podcast" ? "podcast_episode" : "episode";
  const seasons = [...new Set(episodes.filter((item) => item.kind !== "clip").map((item) => item.season))].sort((a, b) => (a ?? 0) - (b ?? 0));
  const last = seasons.at(-1) ?? null;
  const nextEpisode = Math.max(0, ...episodes.filter((item) => item.season === last).map((item) => item.episode ?? 0)) + 1;
  const start = (nextKind: string, season: number | null, episode: number | null) => `/studio/njc-plus/content/new?parent=${id}&kind=${nextKind}${season !== null ? `&season=${season}` : ""}${episode !== null ? `&episode=${episode}` : ""}`;
  return (
    <Part id="episodes" title="Episodes" plain>
      {!id ? <p className="desk-none">Create this title first, then add its episodes.</p> : (
        <>
          {!seasons.length ? <p className="desk-none">No episodes yet.</p> : null}
          {seasons.map((season) => <div key={season ?? "none"}>{season !== null ? <h3>Season {season}</h3> : null}<ul className="desk-list">{episodes.filter((item) => item.kind !== "clip" && item.season === season).map((item) => <li key={item.id}><Link href={`/studio/njc-plus/content/${item.id}`}>{item.episode !== null ? `${item.episode}. ` : ""}{item.title}</Link><span>{premiumStatusLabel(item.status)}</span></li>)}</ul></div>)}
          <div className="composer__row"><Link href={start(child, last, nextEpisode)}>Add {last !== null && seasons.length > 1 ? `season ${last}, ` : ""}episode {nextEpisode}</Link>{last !== null && child === "episode" ? <Link href={start(child, last + 1, 1)}>Start season {last + 1}</Link> : null}</div>
        </>
      )}
    </Part>
  );
}

function Part({ id, title, plain = false, children }: { id: string; title: string; plain?: boolean; children: React.ReactNode }) {
  return <section className="desk-section" id={id}><header><h2>{title}</h2></header>{plain ? <div className="title-editor__plain">{children}</div> : <div className="desk-form__grid">{children}</div>}</section>;
}
/** Keeps the raw text while typing, so a blank line does not vanish before the next paragraph starts. */
function BodyInput({ value, rows, onChange }: { value: string[]; rows: number; onChange: (value: string[]) => void }) {
  const [draft, setDraft] = useState(() => value.join("\n\n"));
  const split = (input: string) => input.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const shown = JSON.stringify(split(draft)) === JSON.stringify(value.map((paragraph) => paragraph.trim()).filter(Boolean)) ? draft : value.join("\n\n");
  return <textarea rows={rows} value={shown} onChange={(event) => { setDraft(event.target.value); onChange(split(event.target.value)); }} />;
}
function UrlAssetPicker({ label, options, url, placeholder, onPick }: { label: string; options: GuidedOption[]; url: string | null; placeholder: string; onPick: (url: string | null, asset?: GuidedOption) => void }) {
  const known = options.find((option) => option.metadata?.url === url);
  const list = url && !known ? [{ value: url, label: "A file from outside the library", description: url }, ...options] : options;
  return <GuidedEntityPicker label={label} value={known?.value ?? url} options={list} placeholder={placeholder} onChange={(value) => { const asset = options.find((option) => option.value === value); onPick(asset ? text(asset.metadata?.url) : value, asset); }} />;
}
function ArtField({ label, hint, options, url, alt, altLabel = "Describe the picture", onPick, onAlt }: { label: string; hint: string; options: GuidedOption[]; url: string | null; alt: string; altLabel?: string; onPick: (url: string | null, asset?: GuidedOption) => void; onAlt: (value: string) => void }) {
  return (
    <div className="desk-field title-editor__art">
      <span>{label}</span>
      {url ? <Image src={url} alt="" width={320} height={180} unoptimized /> : null}
      <UrlAssetPicker label={label} options={options} url={url} placeholder="Choose a picture" onPick={onPick} />
      <small>{hint}</small>
      {url ? <label className="desk-field"><span>{altLabel}</span><input value={alt} maxLength={240} onChange={(event) => onAlt(event.target.value)} /></label> : null}
    </div>
  );
}
type Person = { id?: string; name: string; role?: string };
function PeopleRows({ label, rolePlaceholder, people, onChange }: { label: string; rolePlaceholder: string; people: Person[]; onChange: (people: Person[]) => void }) {
  const [name, setName] = useState(""); const [role, setRole] = useState("");
  const change = (index: number, next: Partial<Person>) => onChange(people.map((person, position) => position === index ? { ...person, ...next } : person));
  const add = () => { if (!name.trim()) return; onChange([...people, { name: name.trim(), ...(role.trim() || label === "credit" ? { role: role.trim() || "With" } : {}) }]); setName(""); setRole(""); };
  return (
    <div className="title-editor__people">
      {people.map((person, index) => <div key={index}><input aria-label={`Role of ${label} ${index + 1}`} value={person.role ?? ""} maxLength={100} onChange={(event) => change(index, { role: event.target.value })} /><input aria-label={`Name of ${label} ${index + 1}`} value={person.name} maxLength={100} onChange={(event) => change(index, { name: event.target.value })} /><span className="composer__order"><button type="button" disabled={index === 0} aria-label={`Move ${person.name} up`} onClick={() => { const next = [...people]; next.splice(index - 1, 0, next.splice(index, 1)[0]!); onChange(next); }}>Up</button><button type="button" aria-label={`Remove ${person.name}`} onClick={() => onChange(people.filter((_, position) => position !== index))}>Remove</button></span></div>)}
      <div><input aria-label={`Role of new ${label}`} placeholder={rolePlaceholder} value={role} maxLength={100} onChange={(event) => setRole(event.target.value)} /><input aria-label={`Name of new ${label}`} placeholder="Name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} /><span className="composer__order"><button type="button" disabled={!name.trim()} onClick={add}>Add</button></span></div>
    </div>
  );
}

function when(value: string) { return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }
function text(value: unknown) { return typeof value === "string" && value ? value : null; }
function slugify(value: string) { return value.toLowerCase().trim().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 180).replace(/-$/, ""); }
function emptyLook(): Look { return { titleLogoUrl: null, titleLogoAlt: null, backdropUrl: null, backdropAlt: null, posterUrl: null, posterAlt: null, trailerUrl: null, trailerPosterUrl: null, trailerCaptionsUrl: null, previewUrl: null, credits: [], contentNotes: null, language: null, audioDescription: false, signLanguage: false, specialReport: false, releaseNote: null, storyIds: [], companionToIds: [], extraType: null, experienceId: null, freeFrom: null, freeUntil: null, exclusiveUntil: null }; }
/** Every stored field is carried through, including people's roles, so saving never drops what this screen does not show. */
function fromRecord(record: PremiumContentRecord): Form {
  const known = Object.fromEntries(Object.keys(premiumContentInput.shape).map((key) => [key, (record as Record<string, unknown>)[key]])) as unknown as Form;
  const time = (value: Date | string | null) => value ? new Date(value).toISOString() : null;
  return { ...known, scheduledAt: time(record.scheduledAt), availableFrom: time(record.availableFrom), availableUntil: time(record.availableUntil), presentation: { ...emptyLook(), ...record.presentation } as Look };
}
function parseRecord(value: unknown) {
  const base = value as PremiumContentRecord | null;
  if (!base || typeof base !== "object" || typeof base.title !== "string" || !Array.isArray(base.body)) return null;
  const parsed = premiumContentInput.safeParse({ ...fromRecord(base), status: "draft" });
  return parsed.success ? { ...parsed.data, presentation: { ...emptyLook(), ...parsed.data.presentation }, announced: parsed.data.announced ?? false } : null;
}
