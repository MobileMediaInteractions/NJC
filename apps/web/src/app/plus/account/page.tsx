import { and, desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumSubscriptions, premiumTiers } from "@harborline/backend/schema";
import { BillingPortalButton } from "@/components/njc-plus/billing-portal-button";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { getAccountIdentity } from "@/lib/auth";
import { resolveNjcPlusSurface, resolvePremiumAccess } from "@/lib/njc-plus";
import { getActiveBetaTesterGrant } from "@/lib/njc-plus-beta";
import { getSiteOrigin } from "@/lib/origin";
import { siteConfig } from "@/lib/site";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import { listAccountPreviews } from "@/lib/njc-plus-preview";
import Link from "next/link";
import { isNjcPlusFeatureEnabled } from "@/lib/feature-flags";

export const metadata = { title: "Account" };

export default async function NjcPlusAccountPage() {
  if (!(await resolveNjcPlusSurface()).available) redirectUnavailableNjcPlus();
  const user = await getAccountIdentity();
  if (!user) redirect("/sign-in?redirect_url=/plus/account");
  const [subscriptions, previews] = hasDatabase()
    ? await Promise.all([getDb()
        .select({
          id: premiumSubscriptions.id,
          status: premiumSubscriptions.status,
          currentPeriodEndsAt: premiumSubscriptions.currentPeriodEndsAt,
          cancelAtPeriodEnd: premiumSubscriptions.cancelAtPeriodEnd,
          providerCustomerId: premiumSubscriptions.providerCustomerId,
          tierName: premiumTiers.name,
          priceCents: premiumTiers.priceCents,
          currency: premiumTiers.currency,
          interval: premiumTiers.interval,
        })
        .from(premiumSubscriptions)
        .innerJoin(
          premiumTiers,
          eq(premiumSubscriptions.tierId, premiumTiers.id),
        )
        .where(
          and(
            eq(premiumSubscriptions.userClerkId, user.clerkId),
            eq(premiumSubscriptions.provider, "stripe"),
          ),
        )
        .orderBy(desc(premiumSubscriptions.updatedAt)), isNjcPlusFeatureEnabled("njc_plus_preview_club").then((enabled) => enabled ? listAccountPreviews(user.clerkId) : [])])
    : [[], []] as const;
  const active = subscriptions.find((subscription) =>
    ["active", "trialing", "past_due"].includes(subscription.status),
  );

  const grant = await getActiveBetaTesterGrant(user.clerkId);
  const access = await resolvePremiumAccess(null, user.clerkId), administrator = access.reason === "administrator";
  return (
    <>
      <NjcPlusHeader />
      <main id="main-content" className="plus-form-page">
        <h1>Account</h1>
        <p>Signed in as {user.email}.</p>
        <section>
          <h2>{active ? active.tierName : administrator ? "Administrator access" : grant ? "Beta access" : access.complimentary ? "Complimentary access" : "No membership"}</h2>
          <p>{active
            ? `${formatMoney(active.priceCents, active.currency)} a ${active.interval}. ${active.status === "past_due" ? "Your last payment did not go through. Update your payment method to keep access." : active.cancelAtPeriodEnd ? "Cancelled; access continues to the end of the period you have paid for" : "Renews automatically"}${active.currentPeriodEndsAt && active.status !== "past_due" ? `${active.cancelAtPeriodEnd ? ", " : " on "}${day.format(active.currentPeriodEndsAt)}.` : active.status === "past_due" ? "" : "."}`
            : administrator ? "Your role opens everything published on NJC+. You don’t need a beta key, and nothing is charged."
            : grant ? `You are testing NJC+ until ${day.format(grant.endsAt)}. ${grant.premiumContentIncluded ? "Your invitation covers the full catalog." : "Your invitation covers selected titles."} Nothing is charged, and access ends by itself.`
              : access.complimentary ? `Provided by The New Jersey Courier${access.expiresAt ? ` until ${day.format(access.expiresAt)}` : ""}.`
                : "Your account has no paid membership or beta access."}</p>
          {subscriptions.some((subscription) => subscription.providerCustomerId) ? <BillingPortalButton /> : null}
          {!active && !grant && !administrator && !access.complimentary ? <Link className="plus-button" href="/plus/invite">Use a beta key</Link> : null}
        </section>
        <section>
          <h2>Viewing</h2>
          <nav className="plus-links" aria-label="Your viewing"><Link href="/plus/my-list">My List</Link><Link href="/plus/history">History</Link>{previews.length ? <Link href="/plus/courier-cut">The Courier Cut</Link> : null}</nav>
        </section>
        <section>
          <h2>Sign-in and devices</h2>
          <nav className="plus-links" aria-label="Account settings"><Link href={`${getSiteOrigin()}/profile`}>Profile and security</Link><Link href={`${getSiteOrigin()}/profile/devices`}>Your devices</Link><Link href={`${getSiteOrigin()}/login/tv`}>Connect a TV</Link></nav>
        </section>
      </main>
    </>
  );
}

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: siteConfig.timezone });
function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}
