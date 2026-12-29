import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeviceList } from "@/components/device-pairing/device-list";
import { getAccountIdentity, isClerkConfigured } from "@/lib/auth";
import { isDevicePairingConfigured } from "@/lib/device-pairing";
import { listDeviceSessions } from "@/lib/device-pairing-service";

export const metadata: Metadata = { title: "Your devices", robots: { index: false, follow: false } };

export default async function DevicesPage() {
  const account = isClerkConfigured() ? await getAccountIdentity() : null;
  if (!account) redirect("/sign-in?redirect_url=/profile/devices");
  const devices = isDevicePairingConfigured() ? await listDeviceSessions(account.clerkId).catch(() => null) : null;
  return (
    <section className="account-page">
      <h1>Your devices</h1>
      <p className="account-page__lead">Everywhere {account.email} is signed in. If you don’t recognize something, sign it out, then change your password.</p>
      <DeviceList initial={devices} />
      <p className="account-page__back"><Link href="/profile">Back to your account</Link></p>
    </section>
  );
}
