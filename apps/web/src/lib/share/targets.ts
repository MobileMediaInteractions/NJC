/*
 * One place that knows how each service accepts a share. Every link here only
 * opens a composer: the person decides what, if anything, gets posted.
 * Evidence for each row is in docs/games/SHARING.md.
 */
export type ShareContent = { url: string; title: string; text: string };
export type ShareTarget = { id: string; name: string; carries: "text and link" | "link only"; href: (content: ShareContent) => string };
const query = (base: string, values: Record<string, string>) => { const url = new URL(base); for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value); return url.toString(); };
const together = ({ text, url }: ShareContent) => `${text}\n\n${url}`;
export const shareTargets: ShareTarget[] = [
  { id: "whatsapp", name: "WhatsApp", carries: "text and link", href: (content) => query("https://wa.me/", { text: together(content) }) },
  { id: "x", name: "X", carries: "text and link", href: (content) => query("https://x.com/intent/post", { text: together(content) }) },
  { id: "bluesky", name: "Bluesky", carries: "text and link", href: (content) => query("https://bsky.app/intent/compose", { text: together(content) }) },
  { id: "threads", name: "Threads", carries: "text and link", href: ({ text, url }) => query("https://www.threads.com/intent/post", { text, url }) },
  { id: "facebook", name: "Facebook", carries: "link only", href: ({ url }) => query("https://www.facebook.com/sharer/sharer.php", { u: url }) },
  { id: "reddit", name: "Reddit", carries: "text and link", href: ({ title, url }) => query("https://www.reddit.com/submit", { url, title }) },
  { id: "linkedin", name: "LinkedIn", carries: "link only", href: ({ url }) => query("https://www.linkedin.com/sharing/share-offsite/", { url }) },
  // Mail apps expect %20, not the plus signs URLSearchParams writes.
  { id: "email", name: "Email", carries: "text and link", href: (content) => `mailto:?subject=${encodeURIComponent(content.title)}&body=${encodeURIComponent(together(content))}` },
];
export const shareText = together;
