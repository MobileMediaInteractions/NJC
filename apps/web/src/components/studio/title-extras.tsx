"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field, NoticeLine, type Notice } from "@/components/studio/desk-form";
import { Button } from "@/components/ui/button";
import { isTrailerExtra, premiumExtraNames, premiumExtraTypes, premiumStatusLabel, type PremiumExtraType } from "@/lib/njc-plus-contract";
import { mediaLength, uploadStudioFile } from "@/lib/studio-upload";
import { youtubeVideoId } from "@/lib/youtube";

export type TitleExtra = { id: string; title: string; status: string; type: string | null };

/** Trailers and other promotion for one title. Each becomes an extra with its own page, listed on the title's page. */
export function TitleExtras({ parent, extras, canPublish }: { parent?: { id: string; slug: string; title: string; imageUrl: string | null; imageAlt: string | null }; extras: TitleExtra[]; canPublish: boolean }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<PremiumExtraType>("trailer");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  if (!parent) return <p className="desk-none">Create this title first, then add its trailers and promos.</p>;
  const owner = parent;
  const label = premiumExtraNames[type];

  async function add(media: { url: string; mimeType: string | null; durationMs: number | null }) {
    const title = name.trim() || `${owner.title}: ${label}`;
    const response = await fetch("/api/v1/studio/njc-plus/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      kind: "clip", status: canPublish ? "published" : "review", title, slug: `${owner.slug}-${type.replaceAll("_", "-")}-${Date.now().toString(36)}`.slice(-180).replace(/^-+/, ""),
      parentId: owner.id, mediaUrl: media.url, mediaMimeType: media.mimeType, durationMs: media.durationMs, imageUrl: owner.imageUrl, imageAlt: owner.imageUrl ? owner.imageAlt || owner.title : null,
      paywallPolicy: "free", globalIntroEnabled: false, presentation: { extraType: type },
    }) }).catch(() => null);
    const payload = await response?.json().catch(() => null) as { error?: { message?: string } } | null;
    if (!response?.ok) throw new Error(payload?.error?.message ?? "The file is in the media library, but it could not be added to this title. Try again.");
    setName(""); setLink("");
    setNotice({ tone: "ok", text: canPublish ? `${title} is on this title’s page.` : `${title} is waiting for review.` });
    router.refresh();
  }
  async function run(work: () => Promise<void>) {
    setNotice(null);
    try { await work(); } catch (error) { setNotice({ tone: "error", text: error instanceof Error ? error.message : "That could not be added." }); }
    finally { setProgress(""); }
  }
  const take = (chosen: File) => run(async () => {
    setProgress(`Uploading ${chosen.name}`);
    const durationMs = await mediaLength(chosen);
    const blob = await uploadStudioFile(chosen, "public", (value) => setProgress(`Uploading ${chosen.name}: ${Math.round(value)}%`));
    setProgress("Adding it to the page");
    await add({ url: blob.url, mimeType: blob.contentType ?? chosen.type, durationMs });
  });
  const addLink = () => run(async () => {
    const id = youtubeVideoId(link.trim());
    if (!id) throw new Error("That isn’t the address of a YouTube video. Copy it from the video’s Share button.");
    setProgress("Adding it to the page");
    await add({ url: `https://www.youtube.com/watch?v=${id}`, mimeType: null, durationMs: null });
  });
  const list = (title: string, items: TitleExtra[]) => items.length ? <><h3>{title}</h3><ul className="desk-list">{items.map((item) => <li key={item.id}><Link href={`/studio/njc-plus/content/${item.id}`}>{item.title}</Link><span>{item.type ? premiumExtraNames[item.type as PremiumExtraType] : "Extra"}, {premiumStatusLabel(item.status).toLowerCase()}</span></li>)}</ul></> : null;

  return (
    <div className="title-extras">
      {list("Trailers", extras.filter((item) => isTrailerExtra(item.type)))}
      {list("More", extras.filter((item) => !isTrailerExtra(item.type)))}
      <h3>Add a trailer or promo</h3>
      <div className="desk-form__grid">
        <Field label="What it is"><select value={type} disabled={Boolean(progress)} onChange={(event) => setType(event.target.value as PremiumExtraType)}>{premiumExtraTypes.map((value) => <option key={value} value={value}>{premiumExtraNames[value]}</option>)}</select></Field>
        <Field label="Name" hint={`Left empty: ${owner.title}: ${label}`}><input value={name} maxLength={200} disabled={Boolean(progress)} onChange={(event) => setName(event.target.value)} /></Field>
        <div className="desk-field"><span>Upload a video</span><input ref={file} type="file" hidden accept="video/mp4,video/webm,video/quicktime" aria-label="Video file" onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ""; if (chosen) void take(chosen); }} /><Button type="button" variant="outline" disabled={Boolean(progress)} onClick={() => file.current?.click()}>Choose a file</Button><small>MP4 plays everywhere. Up to 500 MB, but every view counts against the site’s monthly allowance, so keep it small.</small></div>
        <div className="desk-field"><span>Or use a YouTube video</span><input type="url" aria-label="YouTube address" value={link} placeholder="https://youtu.be/" disabled={Boolean(progress)} onChange={(event) => setLink(event.target.value)} /><Button type="button" variant="outline" disabled={Boolean(progress) || !link.trim()} onClick={() => void addLink()}>Add from YouTube</Button><small>Takes up no storage. Best for long or high-resolution videos.</small></div>
      </div>
      {progress ? <p className="desk-notice" role="status">{progress}</p> : <NoticeLine notice={notice} />}
    </div>
  );
}
