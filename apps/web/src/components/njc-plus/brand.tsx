import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";
import { PlusNav, type PlusNavItem } from "@/components/njc-plus/nav";
import { Suspense } from "react";
import { getAccountIdentity } from "@/lib/auth";
import { getNjcPlusFlags } from "@/lib/feature-flags";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { loadPlusFooterPages } from "@/lib/njc-plus-footer";
import { plusHref } from "@/lib/njc-plus-item";
import { listAccountPreviews } from "@/lib/njc-plus-preview";
import { getSiteOrigin } from "@/lib/origin";

export function NjcPlusLogo() {
  return <Image src={njcPlusAssets.primaryDark} width={176} height={50} alt="NJC+" priority unoptimized />;
}

export async function NjcPlusHeader({ studioPreview = false, surface = "njc-plus", as }: { studioPreview?: boolean; surface?: "njc-plus" | "courier-cut"; /** Shows the navigation someone with these features would see. */ as?: readonly string[] }) {
  const [storedFlags, account, access] = await Promise.all([
    getNjcPlusFlags(),
    studioPreview ? null : getAccountIdentity(),
    studioPreview || as ? null : resolveNjcPlusSurface(),
  ]);
  const flags = new Map<string, boolean>(storedFlags.map((flag) => [flag.key, flag.effective]));
  const visible = (key: string) => studioPreview || as?.includes(key) || flags.get(key) === true || access?.betaFeatureKeys.includes(key) === true;
  const hasCourierCut = as ? false : studioPreview || (account && visible("njc_plus_preview_club") ? (await listAccountPreviews(account.clerkId)).length > 0 : false);
  const courierCut = surface === "courier-cut";
  const accountHref = "/plus/account";
  const link = (path: string) => plusHref(path, studioPreview);
  const items: PlusNavItem[] = courierCut
    ? [{ href: "/plus", label: "NJC+" }]
    : [
        ...(visible("njc_plus_video") ? [{ href: link("/plus/watch"), label: "Watch" }] : []),
        ...(visible("njc_plus_audio") || visible("njc_plus_podcasts") ? [{ href: link("/plus/listen"), label: "Listen" }] : []),
        { href: link("/plus/reporting"), label: "Reporting" },
        ...(visible("njc_plus_live") ? [{ href: link("/plus/live"), label: "Live" }] : []),
        { href: link("/plus/games"), label: "Games" },
        { href: link("/plus/discover"), label: "Discover" },
        ...(hasCourierCut ? [{ href: "/plus/courier-cut", label: "Courier Cut" }] : []),
      ];
  return (
    <>
      {studioPreview ? <p className="plus-preview-bar">Staff preview. Unpublished titles are shown and nothing here is public.</p> : null}
      <a className="plus-skip" href="#main-content">Skip to content</a>
      <header className="plus-header">
        <Link href={courierCut ? "/" : link("/plus")} className="plus-header__logo" aria-label={courierCut ? "The Courier Cut home" : "NJC+ home"}><NjcPlusLogo /></Link>
        <PlusNav items={items} />
        <div className="plus-header__own">
          {!courierCut && visible("njc_plus_search") ? <Link href={link("/plus/search")} aria-label="Search NJC+"><Search aria-hidden="true" /></Link> : null}
          {!courierCut && account ? <Link href="/plus/my-list">My List</Link> : null}
          <Link href={account ? accountHref : `${getSiteOrigin()}/sign-in?redirect_url=${encodeURIComponent(accountHref)}`}>{account ? "Account" : "Sign in"}</Link>
        </div>
      </header>
    </>
  );
}

export function NjcPlusFooter() {
  const origin = getSiteOrigin();
  return (
    <footer className="plus-footer">
      <NjcPlusLogo />
      <p>Films, shows, audio and reporting from The New Jersey Courier.</p>
      <nav aria-label="Site"><Link href={origin}>The New Jersey Courier</Link><Suspense fallback={null}><FooterPages /></Suspense></nav>
    </footer>
  );
}

/** Only pages that exist right now. */
async function FooterPages() {
  return (await loadPlusFooterPages()).map((page) => <Link key={page.href} href={page.href}>{page.label}</Link>);
}
