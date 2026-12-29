"use client";

/** Carries the page someone was heading for through sign-in. */
export function StudioSignInLink({ href }: { href: string }) {
  return <a className="auth__button" href={href} onClick={(event) => { event.currentTarget.href = `${href}?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`; }}>Sign in</a>;
}
