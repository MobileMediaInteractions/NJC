import type { Metadata } from "next";
import { UserProfile } from "@clerk/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOptionalAccountId, isClerkConfigured } from "@/lib/auth";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

export default async function ProfilePage() {
  if (!isClerkConfigured()) redirect("/sign-in");
  if (!await getOptionalAccountId()) redirect("/sign-in?redirect_url=/profile");
  return (
    <section className="account-page">
      <h1>Your account</h1>
      <nav aria-label="Your account" className="account-page__links"><Link href="/saved">Saved stories</Link><Link href="/profile/devices">Your devices</Link><Link href="/login/tv">Connect a TV</Link></nav>
      <UserProfile path="/profile" routing="path" appearance={{ variables: { borderRadius: "2px", colorPrimary: "#1f5744" }, elements: { rootBox: "account-page__provider", cardBox: "account-page__provider-box" } }} />
    </section>
  );
}
