"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Bookmark, Menu, UserRound } from "lucide-react";
import type { LiveCoverageEvent, Story, WeatherSnapshot } from "@harborline/contracts";
import { PwaInstallButton } from "@/components/pwa/public-pwa-shell";
import { SearchOverlayV2 } from "@/components/site-v2/search-overlay-v2";
import { ThemeMenu } from "@/components/theme-menu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { SiteAccountAction } from "@/lib/site-account";
import type { SiteConfiguration } from "@/lib/site-settings";

type HeaderProps = {
  publication: SiteConfiguration["publication"];
  navigation: SiteConfiguration["navigation"];
  features: SiteConfiguration["features"];
  accountAction: SiteAccountAction;
  plusEnabled: boolean;
  weather: WeatherSnapshot | null;
  liveEvent: LiveCoverageEvent | null;
  latestStory: Story | null;
  audioAvailable: boolean;
  gamesOpen: boolean;
};

function isHere(pathname: string, href: string) {
  if (!href.startsWith("/")) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeaderV3({ publication, navigation, features, accountAction, plusEnabled, weather, liveEvent, latestStory, audioAvailable, gamesOpen }: HeaderProps) {
  const pathname = usePathname();
  const track = useRef<HTMLDivElement>(null);
  const breaking = latestStory?.isBreaking && !isHere(pathname, `/story/${latestStory.slug}`) ? latestStory : null;
  const formatLinks = [
    { label: "Watch", href: "/watch" },
    ...(audioAvailable ? [{ label: "Listen", href: "/listen" }] : []),
    { label: "Live", href: "/live" },
    ...(gamesOpen ? [{ label: "Games", href: "/games" }] : []),
    ...(plusEnabled ? [{ label: "NJC+", href: "/plus" }] : []),
  ];
  const sections = navigation.filter((item) => item.href !== "/" && !formatLinks.some((format) => format.href === item.href));

  // Keep the current stop visible when the sections scroll on small screens.
  useEffect(() => {
    const current = track.current?.querySelector<HTMLElement>("[aria-current='page']");
    if (!track.current || !current) return;
    const overflow = current.offsetLeft + current.offsetWidth - track.current.clientWidth;
    track.current.scrollLeft = overflow > 0 ? overflow + 48 : 0;
  }, [pathname]);

  const link = (item: { label: string; href: string }) => (
    <Link key={item.href} href={item.href} aria-current={isHere(pathname, item.href) ? "page" : undefined}>{item.label}</Link>
  );

  return (
    <header className="v3-header">
      <a href="#main-content" className="v3-skip">Skip to content</a>
      <div className="v3-masthead v3-page">
        <Link href="/" className="v3-wordmark" aria-label={`${publication.name}, home`}>{publication.name}</Link>
        <nav className="v3-tools" aria-label="Reader tools">
          {features.weather && weather ? (
            <Link href="/weather" className="v3-tool v3-tool--wide">{weather.location ? `${weather.location} ` : ""}{Math.round(weather.temperature)}°</Link>
          ) : null}
          <SearchOverlayV2 skin="v3" label="Search" />
          <Link href="/saved" className="v3-tool v3-tool--wide" aria-current={isHere(pathname, "/saved") ? "page" : undefined}><Bookmark aria-hidden="true" /><span>Saved</span></Link>
          <span className="v3-tool--wide"><ThemeMenu /></span>
          <Link href={accountAction.href} className="v3-tool v3-tool--wide v3-account"><UserRound aria-hidden="true" /><span>{accountAction.label === "Sign In" ? "Sign in" : accountAction.label}</span></Link>
          <Sheet>
            <SheetTrigger asChild><button type="button" className="v3-tool v3-menu-button"><Menu aria-hidden="true" /><span className="sr-only">Open menu</span></button></SheetTrigger>
            <SheetContent side="right" className="v3-menu">
              <SheetHeader><SheetTitle className="v3-wordmark">{publication.name}</SheetTitle></SheetHeader>
              <nav aria-label="All sections">
                <ul className="v3-menu__formats">
                  {[{ label: "Today", href: "/" }, ...formatLinks].map((item) => <li key={item.href}><SheetClose asChild>{link(item)}</SheetClose></li>)}
                </ul>
                <ul className="v3-menu__sections">
                  {sections.map((item) => <li key={item.href}><SheetClose asChild>{link(item)}</SheetClose></li>)}
                </ul>
                <ul className="v3-menu__reader">
                  <li><SheetClose asChild>{link({ label: "Saved stories", href: "/saved" })}</SheetClose></li>
                  {features.newsletters ? <li><SheetClose asChild>{link({ label: "Newsletters", href: "/newsletter" })}</SheetClose></li> : null}
                  {features.weather ? <li><SheetClose asChild>{link({ label: "Weather", href: "/weather" })}</SheetClose></li> : null}
                  <li><SheetClose asChild>{link({ label: "Send a news tip", href: "/tips" })}</SheetClose></li>
                  <li><SheetClose asChild><Link href={accountAction.href}>{accountAction.label === "Sign In" ? "Sign in" : accountAction.label}</Link></SheetClose></li>
                </ul>
                <div className="v3-menu__device"><span>Appearance</span><ThemeMenu /></div>
                <PwaInstallButton />
              </nav>
            </SheetContent>
          </Sheet>
        </nav>
      </div>

      <nav className={`v3-route${pathname === "/" ? " v3-route--home" : ""}`} aria-label="Primary navigation">
        <div className="v3-route__track v3-page" ref={track}>
          {link({ label: "Today", href: "/" })}
          {sections.map(link)}
          <span className="v3-route__formats">
            {formatLinks.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isHere(pathname, item.href) ? "page" : undefined} className={item.href === "/live" && liveEvent ? "is-live" : undefined}>
                {item.label}{item.href === "/live" && liveEvent ? <span className="sr-only">, coverage under way</span> : null}
              </Link>
            ))}
          </span>
        </div>
      </nav>

      {liveEvent && !isHere(pathname, `/live/${liveEvent.slug}`) && pathname !== "/" ? (
        <Link href={`/live/${liveEvent.slug}`} className="v3-alert"><span className="v3-page"><strong>Live</strong> {liveEvent.title}</span></Link>
      ) : breaking && pathname !== "/" ? (
        <Link href={`/story/${breaking.slug}`} className="v3-alert"><span className="v3-page"><strong>Breaking</strong> {breaking.headline}</span></Link>
      ) : null}
    </header>
  );
}
