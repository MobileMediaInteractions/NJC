import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="lost">
      <Link href="/" className="lost__name">The New Jersey Courier</Link>
      <h1>We can’t find that page</h1>
      <p>The address may be wrong, or the page may have moved.</p>
      <form action="/search" role="search"><label htmlFor="lost-search">Search the Courier</label><div><input id="lost-search" name="q" type="search" required /><button>Search</button></div></form>
      <p><Link href="/">Front page</Link> <Link href="/latest">Latest news</Link></p>
    </main>
  );
}
