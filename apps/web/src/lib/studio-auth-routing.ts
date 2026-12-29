const defaultStudioHost = "studio.thejerseycourier.com";

export function resolveStudioAuthRouting(
  requestHost: string | null,
  studioHost = process.env.NEXT_PUBLIC_STUDIO_HOST ?? defaultStudioHost,
) {
  const host = normalizeHost(requestHost);
  const cleanStudioHost = normalizeHost(studioHost);
  const usesCleanStudioPaths = Boolean(host && host === cleanStudioHost);

  return usesCleanStudioPaths
    ? {
        signInPath: "/sign-in",
        signInUrl: "/sign-in",
        afterSignInUrl: "/",
        usesCleanStudioPaths,
      }
    : {
        signInPath: "/studio/sign-in",
        signInUrl: "/studio/sign-in",
        afterSignInUrl: "/studio",
        usesCleanStudioPaths,
      };
}

function normalizeHost(value: string | null | undefined) {
  return value?.trim().toLowerCase().replace(/:\d+$/, "") ?? "";
}

/**
 * The Studio page someone was heading for, when it is safe to return there.
 * Studio's own sign-in and anything outside this host fall back to the desk.
 */
export function studioReturnPath(value: unknown, routing: { afterSignInUrl: string; usesCleanStudioPaths: boolean }) {
  if (typeof value !== "string" || value.length > 1024 || !/^\/(?![/\\])/.test(value) || /[\\\u0000-\u0020\u007f]/.test(value)) return routing.afterSignInUrl;
  let path: string;
  try { const url = new URL(value, "https://studio.invalid"); if (url.origin !== "https://studio.invalid") return routing.afterSignInUrl; path = decodeURIComponent(url.pathname); } catch { return routing.afterSignInUrl; }
  if (path.startsWith("//") || path.includes("\\") || /^\/(?:studio\/)?(?:sign-in|sign-up|api)(?:\/|$)/.test(path)) return routing.afterSignInUrl;
  if (!routing.usesCleanStudioPaths && !/^\/studio(?:\/|$)/.test(path)) return routing.afterSignInUrl;
  return value;
}
