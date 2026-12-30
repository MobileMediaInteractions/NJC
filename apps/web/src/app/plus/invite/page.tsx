import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NjcPlusLogo } from "@/components/njc-plus/brand";
import { InviteFlow } from "@/components/njc-plus/invite-flow";
import { getAccountIdentity, getOptionalAccountId } from "@/lib/auth";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { siteConfig } from "@/lib/site";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Beta invitation",
  description: "NJC+ is open by invitation.",
  robots: { index: false, follow: false },
  // The key lives in the address fragment; no referrer keeps the page itself private too.
  referrer: "no-referrer",
};

export default async function InvitePage() {
  const [signedInId, account, surface] = await Promise.all([getOptionalAccountId(), getAccountIdentity(), resolveNjcPlusSurface()]);
  // Anyone who can already open NJC+, by key, by account or as an administrator, has nothing to enter.
  // The empty fragment stops the browser carrying a key from the invitation link into the next address.
  if (surface.available) redirect("/plus#");
  return (
    <main id="main-content" className="invite">
      <div className="invite__art" aria-hidden="true"><Image src={njcPlusAssets.signalField} alt="" fill priority sizes="100vw" /></div>
      <div className="invite__panel">
        <NjcPlusLogo />
        <InviteFlow account={account ? { name: account.name, email: account.email } : null} unverified={Boolean(signedInId && !account)} timeZone={siteConfig.timezone} />
      </div>
    </main>
  );
}
