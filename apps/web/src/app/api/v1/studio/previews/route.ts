import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getStudioUser } from "@/lib/auth";
import { failure, sameSite } from "@/lib/games/request";
import { getRequestOrigin, getSiteOrigin } from "@/lib/origin";
import { readPreview } from "@/lib/social/inspect";

export const dynamic = "force-dynamic";
const closed = /^\/(?:api|studio|sign-in|sign-up|login|auth|profile|distribution|employee-link|plus\/(?:account|history|my-list|invite|join|preview))(?:\/|$)/;
/** Studio's own address shows Studio pages, so public pages are read from the main site there. */
const readFrom = (request: Request) => new URL(request.url).hostname === (process.env.NEXT_PUBLIC_STUDIO_HOST ?? "studio.thejerseycourier.com") ? getSiteOrigin() : getRequestOrigin(request);
/** Only a public page on this site, whatever address was typed. */
function publicPath(value: string, request: Request) {
  try { const url = new URL(value, getSiteOrigin()), own = [getSiteOrigin(), getRequestOrigin(request)].map((origin) => new URL(origin).host); return own.includes(url.host) && !closed.test(url.pathname) ? `${url.pathname}${url.search}` : null; } catch { return null; }
}
export async function GET(request: Request) {
  if (!(await getStudioUser())) return failure("unauthorized", "Sign in to Studio first.", 401);
  const path = publicPath(new URL(request.url).searchParams.get("address") ?? "", request);
  if (!path) return failure("invalid_request", "Enter the address of a public page on the Courier’s site.", 400);
  try {
    // No cookies are sent, so this sees exactly what a signed-out visitor's chat app sees.
    let target = new URL(path, readFrom(request)), response: Response | null = null;
    for (let hop = 0; hop < 4; hop += 1) {
      response = await fetch(target, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)", accept: "text/html" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
      const next = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null; if (!next) break;
      const safe = publicPath(new URL(next, target).toString(), request); if (!safe) return failure("leaves_site", "That address leads somewhere that isn’t a public page.", 400); target = new URL(safe, readFrom(request));
    }
    const html = (await response!.text()).slice(0, 2_000_000);
    return NextResponse.json({ data: readPreview(html, new URL(path, getSiteOrigin()).toString(), new URL(`${target.pathname}${target.search}`, getSiteOrigin()).toString(), response!.status) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error("Link preview check failed", error); return failure("failed", "The page couldn’t be read. Try again.", 502); }
}
/** Makes the site rebuild one page and its picture. Other apps keep their own copies until they choose to look again. */
export async function POST(request: Request) {
  const user = await getStudioUser();
  if (!sameSite(request) || !user || !["admin", "editor", "producer"].includes(user.role)) return failure("forbidden", "Your role can’t refresh pages.", 403);
  const body = await request.json().catch(() => null), path = publicPath(String(body?.address ?? ""), request); if (!path) return failure("invalid_request", "Enter a public page on the Courier’s site.", 400);
  const clean = path.split("?")[0]; revalidatePath(clean); const story = /^\/story\/([^/]+)$/.exec(clean); if (story) revalidatePath(`/social/story/${story[1]}/image`);
  return NextResponse.json({ data: { refreshed: clean } });
}
