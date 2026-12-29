import { plusMetadata } from "@/lib/social/pages";
import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumOffers } from "@harborline/backend/schema";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { CheckoutButton } from "@/components/njc-plus/checkout-button";
import { isNjcPlusFeatureEnabled, isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { getVisiblePremiumTiers, resolveNjcPlusSurface } from "@/lib/njc-plus";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const generateMetadata = async () => plusMetadata("join", await isNjcPlusPublicEnabled());

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  const surface = await resolveNjcPlusSurface({ preview, feature: "njc_plus_paywalls" });
  if (!surface.available) redirectUnavailableNjcPlus();
  const now = new Date();
  const [tiers, trialsFlag, checkoutFlag, offers] = await Promise.all([
    getVisiblePremiumTiers(surface.studioPreview),
    isNjcPlusFeatureEnabled("njc_plus_trials"),
    isNjcPlusFeatureEnabled("njc_plus_checkout"),
    hasDatabase() ? getDb().select().from(premiumOffers).where(and(
      surface.studioPreview ? undefined : eq(premiumOffers.active, true),
      or(isNull(premiumOffers.startsAt), lte(premiumOffers.startsAt, now)),
      or(isNull(premiumOffers.endsAt), gt(premiumOffers.endsAt, now)),
    )) : [],
  ]);
  const trialsEnabled = surface.studioPreview || trialsFlag;
  const checkoutEnabled = surface.studioPreview || checkoutFlag;
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-form-page">
        <h1>Membership</h1>
        <p>{tiers.length ? "Prices, renewals and trial terms are shown in full before you pay." : "Memberships are not on sale yet."}</p>
        {tiers.length ? (
          <div className="tiers">{tiers.map((tier) => {
            const offer = trialsEnabled ? offers.find((item) => item.tierId === tier.id) : undefined;
            return (
              <article key={tier.id}>
                <h2>{tier.name}</h2>
                <strong>{formatMoney(tier.priceCents, tier.currency)} a {tier.interval}</strong>
                {tier.description ? <p>{tier.description}</p> : null}
                {offer ? <p>{formatMoney(offer.priceCents, tier.currency)} for the first {offer.durationDays} days. {offer.autoRenews ? `Then ${formatMoney(offer.renewalPriceCents ?? tier.priceCents, tier.currency)} a ${tier.interval} until you cancel.` : "It ends by itself."} {offer.promotionalText}</p> : null}
                {tier.benefits.length ? <ul>{tier.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul> : null}
                {checkoutEnabled ? <CheckoutButton tierId={tier.id} offerId={offer?.id} /> : <small>Checkout is closed for now.</small>}
              </article>
            );
          })}</div>
        ) : null}
      </main>
    </>
  );
}
function formatMoney(cents: number, currency: string) { return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100); }
