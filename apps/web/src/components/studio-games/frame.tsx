"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GameArt } from "@/components/games/art-image";
import { wordmark } from "@/games/art/art";
import { studioSections } from "@/components/studio-games/sections";

export function StudioFrame({ children, name }: { children: React.ReactNode; name: string }) {
  const pathname = usePathname(), home = pathname === "/studio/games";
  return (
    <div className={`gs${home ? " gs--home" : ""}`}>
      <a href="#gs-main" className="gs-skip">Skip to content</a>
      <header className="gs-top"><Link href="/studio/games" className="gs-top__name"><GameArt svg={wordmark("games", "dark")} /><span>Studio</span></Link><div><span className="gs-top__who">{name}</span><a href="/games" target="_blank" rel="noopener">See Games</a><Link href="/studio">Back to newsroom</Link></div></header>
      {home ? null : <nav className="gs-rail" aria-label="Games Studio sections"><ul>{studioSections.map((section) => <li key={section.id}><Link href={`/studio/games/${section.id}`} aria-current={pathname.startsWith(`/studio/games/${section.id}`) ? "page" : undefined}>{section.name}</Link></li>)}</ul></nav>}
      <main id="gs-main" className="gs-main">{children}</main>
    </div>
  );
}
