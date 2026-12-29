export type Preview = { url: string; finalUrl: string; status: number; title: string; description: string; image: string; imageAlt: string; width: number; height: number; type: string; siteName: string; card: string; canonical: string; robots: string; inHead: boolean; warnings: string[] };
const decode = (text: string) => text.replace(/&(#x?[\da-f]+|amp|quot|lt|gt|apos|#39);/gi, (_, name: string) => name[0] === "#" ? String.fromCodePoint(name[1]?.toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1))) : { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'" }[name.toLowerCase()] ?? "");
/** Reads a page the way a chat app does: only what is in the first head, with no scripts run. */
export function readPreview(html: string, url: string, finalUrl: string, status: number): Preview {
  const end = html.search(/<\/head>/i), head = end < 0 ? "" : html.slice(0, end), tags = [...head.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => ({ key: /\b(?:property|name)="([^"]*)"/i.exec(tag)?.[1]?.toLowerCase() ?? "", value: decode(/\bcontent="([^"]*)"/i.exec(tag)?.[1] ?? "") }));
  const get = (key: string) => tags.find((tag) => tag.key === key)?.value ?? "", all = (key: string) => tags.filter((tag) => tag.key === key).length;
  const title = get("og:title"), description = get("og:description"), image = get("og:image"), width = Number(get("og:image:width")), height = Number(get("og:image:height")), warnings: string[] = [];
  const canonical = decode(/<link\b[^>]*rel="canonical"[^>]*href="([^"]*)"/i.exec(head)?.[1] ?? ""), inHead = Boolean(title) || !/property="og:title"/i.test(html);
  if (status !== 200) warnings.push(`The page answered ${status}, so most apps will show a bare link.`);
  if (!inHead) warnings.push("The preview arrives after the page’s first part. Some apps will miss it.");
  if (!title) warnings.push("There’s no title."); else if ([...title].length > 90) warnings.push("The title is long. Some apps will cut it.");
  if (!description) warnings.push("There’s no description."); else if ([...description].length < 40) warnings.push("The description is very short.");
  if (!image) warnings.push("There’s no picture."); else { if (!/^https:\/\//.test(image) && !/^http:\/\/localhost/.test(image)) warnings.push("The picture’s address isn’t a full https address."); if (!get("og:image:alt")) warnings.push("The picture has no description."); if (width < 600 || height < 315) warnings.push("The picture is small or its size isn’t stated."); }
  if (get("twitter:card") !== "summary_large_image") warnings.push("X will show a small picture.");
  if (all("og:title") > 1 || all("og:image") > 1) warnings.push("A tag appears twice, so apps may disagree about which to use.");
  if (get("og:url") && canonical && get("og:url") !== canonical) warnings.push("The preview and the page give different lasting addresses.");
  return { url, finalUrl, status, title, description, image, imageAlt: get("og:image:alt"), width, height, type: get("og:type"), siteName: get("og:site_name"), card: get("twitter:card"), canonical, robots: get("robots"), inHead, warnings };
}
