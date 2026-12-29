import { headers } from "next/headers";
import { AuthShell } from "@/components/auth/auth-shell";
import { StudioShell } from "@/components/studio/studio-shell";
import { StudioSignInLink } from "@/components/studio/studio-sign-in-link";
import { SwitchAccount } from "@/components/njc-plus/switch-account";
import { getAccountIdentity, getStudioUser, isClerkConfigured } from "@/lib/auth";
import { resolveStudioAuthRouting } from "@/lib/studio-auth-routing";
import { getSiteOrigin } from "@/lib/origin";

export async function StudioGate({ children }: { children: React.ReactNode }) {
  const viewer = await getStudioUser();
  if (viewer) return <StudioShell viewer={viewer}>{children}</StudioShell>;
  const configured = isClerkConfigured();
  const account = configured ? await getAccountIdentity() : null;
  const requestHeaders = await headers();
  const routing = resolveStudioAuthRouting(requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"));
  return (
    <AuthShell brand="studio">
      {account ? <><h1>This account can’t open Studio</h1><p className="auth__lead">You’re signed in as <strong>{account.email}</strong>, which has no newsroom role. An administrator can add one from Studio’s Team page.</p><div className="auth__actions"><SwitchAccount returnTo={routing.signInUrl} className="auth__button" /><a className="auth__button is-quiet" href={getSiteOrigin()}>Go to the front page</a></div></>
        : configured ? <><h1>Sign in to Studio</h1><p className="auth__lead">Use your newsroom account. You’ll come straight back to this page.</p><div className="auth__actions"><StudioSignInLink href={routing.signInUrl} /></div></>
          : <><h1>Studio is locked</h1><p className="auth__lead">Newsroom sign-in isn’t connected on this deployment, so nobody can open Studio. Set <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> to connect it.</p></>}
    </AuthShell>
  );
}
