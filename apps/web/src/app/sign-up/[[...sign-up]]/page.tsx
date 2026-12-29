import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { isClerkConfigured } from "@/lib/auth";
import { ACCOUNT_CONTINUE_PATH, accountContinueUrl, accountReturnOrigins } from "@/lib/account-sign-in";
import { authFormAppearance } from "@/lib/clerk-appearance";
import { getSiteOrigin } from "@/lib/origin";
import { signInDestination, withReturn } from "@/lib/sign-in-destination";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string }> }) {
  const destination = signInDestination((await searchParams).redirect_url);
  if (!isClerkConfigured()) return <AuthShell brand={destination?.brand}><h1>Accounts aren’t available</h1><p className="auth__lead">New accounts are switched off right now. You can still read every public story.</p><div className="auth__actions"><Link className="auth__button" href="/">Go to the front page</Link></div></AuthShell>;
  return (
    <AuthShell brand={destination?.brand} note={<p>An account is free. It saves stories, keeps your place and manages your alerts.</p>}>
      <h1>Create an account</h1>
      <p className="auth__lead">{destination ? `Then you’ll go to ${destination.name}.` : "It takes a minute, and you’ll need to confirm your email address."}</p>
      <SignUp path="/sign-up" signInUrl={withReturn("/sign-in", destination)} fallbackRedirectUrl={destination ? accountContinueUrl(destination.href, getSiteOrigin(), accountReturnOrigins()) : ACCOUNT_CONTINUE_PATH} appearance={authFormAppearance} />
    </AuthShell>
  );
}
