import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getOptionalAccountId, isClerkConfigured } from "@/lib/auth";
import { ACCOUNT_CONTINUE_PATH, accountContinueUrl, accountReturnOrigins } from "@/lib/account-sign-in";
import { authFormAppearance } from "@/lib/clerk-appearance";
import { isDevicePairingConfigured } from "@/lib/device-pairing";
import { getSiteOrigin } from "@/lib/origin";
import { signInDestination, withReturn } from "@/lib/sign-in-destination";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function SignInPage({ params, searchParams }: { params: Promise<{ "sign-in"?: string[] }>; searchParams: Promise<{ redirect_url?: string }> }) {
  const requested = (await searchParams).redirect_url;
  const firstStep = !(await params)["sign-in"]?.length;
  if (firstStep && await getOptionalAccountId()) redirect(accountContinueUrl(requested, getSiteOrigin(), accountReturnOrigins()));
  const destination = signInDestination(requested);
  if (!isClerkConfigured()) return <AuthShell brand={destination?.brand}><h1>Sign-in isn’t available</h1><p className="auth__lead">Accounts are switched off right now. You can still read every public story.</p><div className="auth__actions"><Link className="auth__button" href="/">Go to the front page</Link></div></AuthShell>;
  return (
    <AuthShell brand={destination?.brand} note={<p>{destination?.brand === "plus" ? "NJC+ uses your Courier account. One sign-in covers reading, watching and listening." : "One account for saved stories, newsletters, alerts and NJC+."}</p>}>
      <h1>Sign in</h1>
      <p className="auth__lead">{destination ? `Then you’ll go to ${destination.name}.` : "Use the account you read the Courier with."}</p>
      <SignIn path="/sign-in" signUpUrl={withReturn("/sign-up", destination)} fallbackRedirectUrl={destination ? accountContinueUrl(destination.href, getSiteOrigin(), accountReturnOrigins()) : ACCOUNT_CONTINUE_PATH} appearance={authFormAppearance} />
      {firstStep && isDevicePairingConfigured() ? <div className="auth__other"><p>Already signed in on your phone?</p><p><a className="auth__link" href={withReturn("/login/quick", destination, "return_to")}>Scan a code instead</a></p></div> : null}
    </AuthShell>
  );
}
