import Link from "next/link";

export default function SiteNotFound() {
  return (
    <div className="lost lost--inside">
      <h1>We can’t find that page</h1>
      <p>The address may be wrong, or the page may have moved.</p>
      <form action="/search" role="search"><label htmlFor="lost-search">Search the Courier</label><div><input id="lost-search" name="q" type="search" required /><button>Search</button></div></form>
      <p><Link href="/">Front page</Link> <Link href="/latest">Latest news</Link></p>
    </div>
  );
}
