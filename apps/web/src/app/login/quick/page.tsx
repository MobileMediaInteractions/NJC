import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { QuickWebSignIn } from "@/components/device-pairing/quick-web-sign-in";
import { getOptionalAccountId, isClerkConfigured } from "@/lib/auth";
import { isDevicePairingConfigured } from "@/lib/device-pairing";
import { signInDestination, withReturn } from "@/lib/sign-in-destination";

export const metadata: Metadata = { title: "Sign in with your phone", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function QuickLoginPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const destination = signInDestination((await searchParams).return_to);
  const signInHref = withReturn("/sign-in", destination);
  if (!isClerkConfigured() || !isDevicePairingConfigured()) return <AuthShell brand={destination?.brand}><h1>Phone sign-in isn’t available</h1><p className="auth__lead">Use your email address instead.</p><div className="auth__actions"><a className="auth__button" href={signInHref}>Sign in</a></div></AuthShell>;
  if (await getOptionalAccountId()) redirect(destination?.href ?? "/profile");
  return (
    <AuthShell brand={destination?.brand} note={<><p><strong>The code can’t sign anyone in by itself.</strong></p><p>It has to be approved on a phone that’s already signed in to your account. Newsroom staff sign in with their usual method.</p></>}>
      <QuickWebSignIn returnTo={destination?.href ?? "/"} returnName={destination?.name ?? "the front page"} signInHref={signInHref} />
    </AuthShell>
  );
}
