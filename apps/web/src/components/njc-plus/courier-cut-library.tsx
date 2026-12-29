import Link from "next/link";
import Image from "@/components/njc-plus/plus-image";
import { plusKindName } from "@/lib/njc-plus-item";
import { siteConfig } from "@/lib/site";

export type CourierCutLibraryItem = { id: string; href: string; title: string; summary: string; kind: string; imageUrl: string | null; imageAlt: string | null; status: string; expiresAt: Date | null };
const statusText: Record<string, string> = { invited: "Not started", viewing: "Started", viewed: "Watched, feedback welcome", feedback_submitted: "Feedback sent" };
const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: siteConfig.timezone });

export function CourierCutLibrary({ items, empty }: { items: CourierCutLibraryItem[]; empty: string }) {
  if (!items.length) return <p className="plus-none">{empty}</p>;
  return (
    <ul className="frames" aria-label="Your Courier Cut invitations">{items.map((item) => (
      <li key={item.id}><article className="frame">
        <div className="frame__art">{item.imageUrl ? <Image src={item.imageUrl} alt={item.imageAlt || ""} fill sizes="(max-width: 60rem) 100vw, 45vw" /> : <span aria-hidden="true">{item.title}</span>}</div>
        <h2><Link href={item.href}>{item.title}</Link></h2>
        <p>{plusKindName(item.kind)}. {statusText[item.status] ?? "Open"}{item.expiresAt ? `. Available until ${day.format(item.expiresAt)}` : ""}</p>
      </article></li>
    ))}</ul>
  );
}
