import { accountReturnOrigins, safeAccountReturnTo } from "@/lib/account-sign-in";
import { getSiteOrigin } from "@/lib/origin";

export type SignInDestination = { href: string; name: string; brand: "courier" | "plus" };

const places: [RegExp, string][] = [
  [/^\/plus\/invite/, "your NJC+ invitation"],
  [/^\/plus/, "NJC+"],
  [/^\/courier-cut/, "The Courier Cut"],
  [/^\/saved/, "your saved stories"],
  [/^\/profile/, "your account"],
  [/^\/login\/(?:tv|approve)/, "the device you’re connecting"],
  [/^\/studio/, "Studio"],
  [/^\/developers/, "the developer portal"],
  [/^\/article/, "the story you were reading"],
];

/** Where sign-in leads, in words the person will recognize. Unsafe addresses are dropped. */
export function signInDestination(value: unknown): SignInDestination | null {
  const origin = getSiteOrigin();
  // Clerk hands back absolute addresses, including this site's own.
  const href = safeAccountReturnTo(value, origin, accountReturnOrigins());
  if (!href || href === "/") return null;
  const url = new URL(href, origin);
  const plusHost = process.env.NEXT_PUBLIC_PLUS_HOST ?? "plus.thejerseycourier.com";
  const path = url.host === plusHost && !url.pathname.startsWith("/plus") ? `/plus${url.pathname}` : url.pathname;
  const studio = url.origin !== new URL(origin).origin && url.origin === originOf(process.env.NEXT_PUBLIC_STUDIO_URL ?? "https://studio.thejerseycourier.com");
  return { href, name: studio ? "Studio" : places.find(([pattern]) => pattern.test(path))?.[1] ?? "where you left off", brand: path.startsWith("/plus") ? "plus" : "courier" };
}

function originOf(value: string) { try { return new URL(value).origin; } catch { return ""; } }

export function withReturn(path: string, destination: SignInDestination | null, name = "redirect_url") {
  return destination ? `${path}?${name}=${encodeURIComponent(destination.href)}` : path;
}
