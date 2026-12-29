import Link from "next/link";
import type { SiteFooterProps } from "@/components/compact-site-footer";
import { PrivacyChoicesButton } from "@/components/cookie-consent";
import { footerNavigation } from "@/lib/footer-navigation";

export function SiteFooterV3({ publication, features, staffPageEnabled = false, easterEggEnabled = false }: SiteFooterProps) {
  const { primary, groups } = footerNavigation(features, staffPageEnabled);
  return (
    <footer className="v3-footer">
      <div className="v3-page">
        <div className="v3-footer__top">
          <Link href="/" className="v3-wordmark" aria-label={`${publication.name}, home`}>{publication.name}</Link>
          <p>Independent journalism from {publication.city}, {publication.state}, covering {publication.region}.</p>
        </div>
        <nav aria-label="Footer" className="v3-footer__groups">
          <div>
            <h2>Start here</h2>
            <ul>{primary.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>{group.links.map(([label, href]) => <li key={href}>{href === "/developers" ? <a href={href}>{label}</a> /* Moves to the API address, so it can’t be loaded in place. */ : <Link href={href}>{label}</Link>}</li>)}</ul>
            </div>
          ))}
        </nav>
        <div className="v3-footer__legal">
          <p data-courier-frequency={easterEggEnabled ? "exit-9" : undefined}>© {new Date().getFullYear()} {publication.name}</p>
          <nav aria-label="Privacy and terms"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><PrivacyChoicesButton className="h-auto p-0" /></nav>
        </div>
      </div>
    </footer>
  );
}
