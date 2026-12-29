import Link from "next/link";
import { notFound } from "next/navigation";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { CourierCutLibrary } from "@/components/njc-plus/courier-cut-library";
import { getAccountIdentity } from "@/lib/auth";
import { courierCutPath } from "@/lib/courier-cut";
import { isNjcPlusFeatureEnabled } from "@/lib/feature-flags";
import { listAccountPreviews } from "@/lib/njc-plus-preview";

export default async function CourierCutInvitePortal() {
  if (!(await isNjcPlusFeatureEnabled("njc_plus_preview_club"))) notFound();
  const account = await getAccountIdentity();
  const previews = account ? await listAccountPreviews(account.clerkId) : [];
  return (
    <>
      <NjcPlusHeader surface="courier-cut" />
      <main id="main-content" className="plus-page">
        <header className="plus-page__head">
          <h1>The Courier Cut</h1>
          <p>A private first look at NJC+ films, shows and reporting, by invitation.</p>
          {account ? null : <div className="dial__actions"><Link className="plus-button" href={`/sign-in?redirect_url=${encodeURIComponent(courierCutPath)}`}>Sign in with the invited account</Link></div>}
        </header>
        {account ? <CourierCutLibrary
          items={previews.map(({ content, invitation, preview }) => ({ id: invitation.id, href: `/plus/${content.slug}`, title: content.title, summary: content.summary, kind: content.kind, imageUrl: content.imageUrl, imageAlt: content.imageAlt, status: invitation.status, expiresAt: invitation.expiresAt ?? preview.expiresAt }))}
          empty={`No screenings are waiting for ${account.email}. If you were invited at another address, sign in with that one.`}
        /> : null}
      </main>
    </>
  );
}
