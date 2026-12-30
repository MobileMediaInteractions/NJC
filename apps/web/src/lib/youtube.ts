/** The id of a YouTube video from any of its usual addresses, or null. */
export function youtubeVideoId(address: string | null | undefined) {
  if (!address) return null;
  let url: URL;
  try { url = new URL(address); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? parts[0]
    : host === "youtube.com" || host === "youtube-nocookie.com"
      ? parts[0] === "watch" ? url.searchParams.get("v") : ["embed", "shorts", "live", "v"].includes(parts[0] ?? "") ? parts[1] : null
      : null;
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
