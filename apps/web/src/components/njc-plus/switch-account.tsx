"use client";

import { useClerk } from "@clerk/nextjs";

/** Rendered only for signed-in people, so the account provider is always present. */
export function SwitchAccount({ beforeLeaving }: { beforeLeaving: () => void }) {
  const { signOut } = useClerk();
  return <button type="button" onClick={() => { beforeLeaving(); void signOut({ redirectUrl: "/sign-in?redirect_url=/plus/invite" }); }}>Use another account</button>;
}
