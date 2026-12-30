import "server-only";

import { unstable_cache } from "next/cache";
import { getSiteOrigin } from "@/lib/origin";

/** Courier pages the NJC+ footer would like to link to. */
export const plusFooterPages = [
  { path: "/terms", label: "Terms" },
  { path: "/privacy", label: "Privacy" },
  { path: "/contact", label: "Contact" },
] as const;

/** Remembered for an hour. A check that could not finish throws, so it is never remembered. */
const pageIsMissing = unstable_cache(async (address: string) => {
  const response = await fetch(address, { method: "HEAD", redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(2_500) });
  if (response.status >= 500) throw new Error(`Footer check answered ${response.status}`);
  return response.status === 404 || response.status === 410;
}, ["njc-plus-footer-page"], { revalidate: 3_600 });

/** Drops any page that answers "not found". One that could not be checked stays, so a slow moment never empties the footer. */
export async function loadPlusFooterPages() {
  const origin = getSiteOrigin();
  const missing = await Promise.all(plusFooterPages.map((page) => pageIsMissing(`${origin}${page.path}`).catch(() => false)));
  return plusFooterPages.filter((_, index) => !missing[index]).map((page) => ({ href: `${origin}${page.path}`, label: page.label }));
}
