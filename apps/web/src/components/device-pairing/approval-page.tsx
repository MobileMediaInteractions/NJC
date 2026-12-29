import { AuthShell } from "@/components/auth/auth-shell";
import { DeviceApproval, type ScannedRequest } from "@/components/device-pairing/device-approval";
import { getAccountIdentity, getOptionalAccountId, isClerkConfigured } from "@/lib/auth";
import { isDevicePairingConfigured } from "@/lib/device-pairing";

export type ApprovalParams = Promise<{ session?: string | string[]; code?: string | string[]; target?: string | string[]; nonce?: string | string[] }>;

const text = (value: unknown) => typeof value === "string" ? value : "";

function scannedRequest(kind: "tv" | "web", params: Awaited<ApprovalParams>): ScannedRequest | null {
  const session = text(params.session), code = text(params.code), nonce = text(params.nonce), target = text(params.target) || "tv";
  const targets = kind === "web" ? ["web"] : ["tv", "androidtv", "roku"];
  if (!/^[0-9a-f-]{36}$/i.test(session) || !/^[2-9A-Z]{3}-?[2-9A-Z]{3}$/.test(code) || !/^hln_claim_[\w-]{40,100}$/.test(nonce) || !targets.includes(target)) return null;
  return { session, code, nonce, target: target as ScannedRequest["target"] };
}

export async function ApprovalPage({ kind, params }: { kind: "tv" | "web"; params: Awaited<ApprovalParams> }) {
  if (!isClerkConfigured() || !isDevicePairingConfigured()) return <AuthShell><h1>Connecting a device isn’t available</h1><p className="auth__lead">Try again later. Nothing is wrong with your device.</p></AuthShell>;
  const scanned = scannedRequest(kind, params);
  const [signedInId, account] = await Promise.all([getOptionalAccountId(), getAccountIdentity()]);
  const path = kind === "web" ? "/login/approve" : "/login/tv";
  const back = scanned ? `${path}?${new URLSearchParams(scanned)}` : path;
  return (
    <AuthShell note={<><p><strong>Didn’t ask for this?</strong></p><p>Decline it. Nobody from the Courier will ever send you a code or ask you to approve a device.</p></>}>
      <DeviceApproval kind={kind} scanned={scanned} account={account ? { name: account.name, email: account.email } : null} unverified={Boolean(signedInId && !account)} signInHref={`/sign-in?redirect_url=${encodeURIComponent(back)}`} codeSignInHref={`/sign-in?redirect_url=${encodeURIComponent(path)}`} />
    </AuthShell>
  );
}
