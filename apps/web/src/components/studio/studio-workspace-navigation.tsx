"use client";

import { PublicLink } from "@/components/studio/public-link";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { symbol } from "@/games/art/art";
import { brandAssets } from "@/lib/assets";
import {
  studioHubsForEnvironment,
  studioNavigationHref,
  type StudioEnvironment,
  type StudioNavigationHub,
  type StudioNavigationItem,
} from "@/lib/studio-navigation";

const singleHubs = new Set(["overview", "teamspace", "control"]);

export function StudioWorkspaceNavigation({
  hubs,
  activeHub,
  activeItem,
  environment,
  cleanStudioPaths,
  tipBadge,
  newTipCount,
  chatBadge,
  unreadChatCount,
  onNavigate,
}: {
  hubs: StudioNavigationHub[];
  activeHub: StudioNavigationHub;
  activeItem: StudioNavigationItem | undefined;
  environment: StudioEnvironment;
  cleanStudioPaths: boolean;
  tipBadge: string | null;
  newTipCount: number;
  chatBadge: string | null;
  unreadChatCount: number;
  onNavigate?: () => void;
}) {
  const visible = studioHubsForEnvironment(hubs, environment);
  const plusHome = hubs.find((hub) => hub.id === "njc-plus")?.items[0];
  const mediaHome = hubs.flatMap((hub) => hub.items).find((item) => item.id === "media");
  const gamesHome = hubs.find((hub) => hub.id === "games")?.items[0];
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const badge = (item: StudioNavigationItem) =>
    item.id === "tips" && tipBadge ? <b aria-label={`${newTipCount} new news tips`}>{tipBadge}</b>
      : item.id === "chat" && chatBadge ? <b aria-label={`${unreadChatCount} unread team messages`}>{chatBadge}</b> : null;
  const link = (item: StudioNavigationItem, label = item.label) => (
    <Link
      href={studioNavigationHref(item.href, cleanStudioPaths)}
      onClick={onNavigate}
      aria-current={activeItem?.id === item.id ? "page" : undefined}
    >
      <span>{label}</span>{badge(item)}
    </Link>
  );

  return (
    <div className="studio-nav">
      <div className="studio-nav__brand">
        {environment === "plus" ? (
          <>
            <Link href={studioNavigationHref("/studio/njc-plus", cleanStudioPaths)} onClick={onNavigate} className="studio-nav__home"><Image src="/assets/njc-plus/v1/njc-plus-primary-dark.svg" alt="NJC+" width={104} height={30} unoptimized priority /><span>Studio</span></Link>
            <Link href={studioNavigationHref("/studio", cleanStudioPaths)} onClick={onNavigate} className="studio-nav__back">Back to the newsroom</Link>
          </>
        ) : (
          <Link href={studioNavigationHref("/studio", cleanStudioPaths)} onClick={onNavigate} className="studio-nav__home"><Image src={brandAssets.mark} alt="" width={34} height={34} /><span>Courier Studio</span></Link>
        )}
        {environment === "newsroom" && plusHome ? (
          <Link href={studioNavigationHref(plusHome.href, cleanStudioPaths)} onClick={onNavigate} className="studio-nav__plus">
            <Image src="/assets/njc-plus/v1/njc-plus-primary-dark.svg" alt="NJC+" width={92} height={26} unoptimized />
            <span>Open NJC+ Studio</span>
          </Link>
        ) : null}
      </div>

      <nav aria-label={environment === "plus" ? "NJC+ Studio" : "Newsroom Studio"}>
        {environment === "plus" ? visible.map((hub) => <PlusGroups key={hub.id} hub={hub} link={link} media={mediaHome} />) : visible.filter((hub) => hub.id !== "games").map((hub) => {
          if (singleHubs.has(hub.id) && hub.items.length === 1) return <div key={hub.id} className="studio-nav__single">{link(hub.items[0]!)}</div>;
          const open = toggled[hub.id] ?? (hub.id === activeHub.id || hub.id === "overview" || hub.id === "editorial" || hub.id === "front-page");
          const waiting = !open && hub.items.some((item) => badge(item));
          return (
            <div key={hub.id} className="studio-nav__group">
              <button type="button" aria-expanded={open} aria-controls={`studio-nav-${hub.id}`} onClick={() => setToggled((current) => ({ ...current, [hub.id]: !open }))}>
                <span>{hub.label}</span>{waiting ? <i aria-label="Has new items" /> : null}
              </button>
              <ul id={`studio-nav-${hub.id}`} hidden={!open}>{hub.items.map((item) => <li key={item.id}>{link(item)}</li>)}</ul>
            </div>
          );
        })}
      </nav>

      <div className="studio-nav__foot">
        {environment === "newsroom" && gamesHome ? <Link href={studioNavigationHref(gamesHome.href, cleanStudioPaths)} onClick={onNavigate} className="studio-nav__games"><span className="studio-nav__games-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: symbol("games") }} /><span>Open Games Studio</span></Link> : null}
        {environment === "plus" ? <a href="/plus?preview=studio" target="_blank" rel="noopener noreferrer">Preview as a member</a> : <PublicLink href="/" onClick={onNavigate}>View the public site</PublicLink>}
      </div>
    </div>
  );
}

const plusGroups: Array<{ label: string; ids: string[] }> = [
  { label: "Programming", ids: ["njc-plus-overview", "njc-plus-content", "njc-plus-homepage", "njc-plus-intros", "njc-plus-previews"] },
  { label: "Members", ids: ["njc-plus-beta", "njc-plus-access", "njc-plus-commerce", "njc-plus-credits", "njc-plus-comments"] },
  { label: "Operations", ids: ["njc-plus-analytics", "njc-plus-flags", "njc-plus-audit"] },
];

function PlusGroups({ hub, link, media }: { hub: StudioNavigationHub; /** Shared with the newsroom, so it opens there. */ media?: StudioNavigationItem; link: (item: StudioNavigationItem) => React.ReactNode }) {
  const known = new Set(plusGroups.flatMap((group) => group.ids));
  const groups = [...plusGroups, { label: "More", ids: hub.items.filter((item) => !known.has(item.id)).map((item) => item.id) }];
  return groups.map((group) => {
    const items = group.ids.flatMap((id) => [...hub.items.filter((item) => item.id === id), ...(id === "njc-plus-content" && media ? [media] : [])]);
    return items.length ? (
      <div key={group.label} className="studio-nav__group">
        <p>{group.label}</p>
        <ul>{items.map((item) => <li key={item.id}>{link(item)}</li>)}</ul>
      </div>
    ) : null;
  });
}
