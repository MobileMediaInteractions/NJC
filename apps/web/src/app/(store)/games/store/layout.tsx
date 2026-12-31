import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { AudienceTracker } from "@/components/audience-tracker";
import { getOptionalAccountId } from "@/lib/auth";
import "./store.css";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#2c2140", colorScheme: "light" };
export const metadata: Metadata = { title: { default: "NJC Games", template: "%s | NJC Games" }, description: "Full-length games from The New Jersey Courier, played in your browser." };

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const signedIn = Boolean(await getOptionalAccountId());
  return (
    <div className="store"><AudienceTracker />
      <a className="store__skip" href="#main-content">Skip to the games</a>
      <header className="store__bar"><Link href="/games/store" className="store__name">NJC Games</Link>
        <nav aria-label="Game store"><Link href="/games/store">Store</Link><Link href="/games">Daily puzzles</Link>{signedIn ? <Link href="/games/store/library">Your games</Link> : <Link href="/sign-in?redirect_url=/games/store">Sign in</Link>}</nav></header>
      {children}
      <footer className="store__foot"><p>Made by The New Jersey Courier.</p><nav aria-label="About"><Link href="/">The Courier</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/accessibility">Accessibility</Link></nav></footer>
    </div>
  );
}
