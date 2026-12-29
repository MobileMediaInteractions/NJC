import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getStudioUser, isClerkConfigured } from "@/lib/auth";
import { authFormAppearance } from "@/lib/clerk-appearance";
import { resolveStudioAuthRouting, studioReturnPath } from "@/lib/studio-auth-routing";

export const metadata: Metadata = { title: "Sign in" };

export default async function StudioSignInPage({ params, searchParams }: { params: Promise<{ "sign-in"?: string[] }>; searchParams: Promise<{ redirect_url?: string }> }) {
  const configured = isClerkConfigured();
  const requestHeaders = await headers();
  const routing = resolveStudioAuthRouting(requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"));
  const returnTo = studioReturnPath((await searchParams).redirect_url, routing);
  if (configured && !(await params)["sign-in"]?.length && await getStudioUser()) redirect(returnTo);
  return (
    <AuthShell brand="studio" note={<p>Phone codes can’t open Studio. Staff always sign in here with their own account.</p>}>
      {configured ? <><h1>Sign in to Studio</h1><p className="auth__lead">{returnTo === routing.afterSignInUrl ? "Use your newsroom account." : "Use your newsroom account. Then you’ll go back to the page you asked for."}</p><SignIn routing="path" path={routing.signInPath} forceRedirectUrl={returnTo} appearance={authFormAppearance} /></>
        : <><h1>Studio is locked</h1><p className="auth__lead">Newsroom sign-in isn’t connected on this deployment, so nobody can open Studio.</p></>}
    </AuthShell>
  );
}
