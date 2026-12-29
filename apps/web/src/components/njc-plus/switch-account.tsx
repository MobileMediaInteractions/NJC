"use client";

import { useClerk } from "@clerk/nextjs";

/** Rendered only for signed-in people, so the account provider is always present. */
export function SwitchAccount({ beforeLeaving, returnTo = "/sign-in?redirect_url=/plus/invite", className }: { beforeLeaving?: () => void; returnTo?: string; className?: string }) {
  const { signOut } = useClerk();
  return <button type="button" className={className} onClick={() => { beforeLeaving?.(); void signOut({ redirectUrl: returnTo }); }}>Use another account</button>;
}
