import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { CourierCutLibrary } from "@/components/njc-plus/courier-cut-library";
import { getAccountIdentity } from "@/lib/auth";
import { isNjcPlusFeatureEnabled } from "@/lib/feature-flags";
import { listAccountPreviews } from "@/lib/njc-plus-preview";

export const metadata: Metadata = { title: "The Courier Cut" };

export default async function CourierCutInNjcPlusPage() {
  if (!(await isNjcPlusFeatureEnabled("njc_plus_preview_club"))) notFound();
  const account = await getAccountIdentity();
  if (!account) redirect("/sign-in?redirect_url=/plus/courier-cut");
  const previews = await listAccountPreviews(account.clerkId);
  return (
    <>
      <NjcPlusHeader />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head"><h1>The Courier Cut</h1><p>Unreleased work, shared privately with a few viewers. What you watch and say here stays between you and the NJC+ team.</p></header>
        <CourierCutLibrary
          items={previews.map(({ content, invitation, preview }) => ({ id: invitation.id, href: `/plus/${content.slug}`, title: content.title, summary: content.summary, kind: content.kind, imageUrl: content.imageUrl, imageAlt: content.imageAlt, status: invitation.status, expiresAt: invitation.expiresAt ?? preview.expiresAt }))}
          empty="You have no private screenings right now. The NJC+ team invites viewers title by title."
        />
      </main>
    </>
  );
}
