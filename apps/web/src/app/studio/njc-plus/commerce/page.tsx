import { getDb, hasDatabase } from "@harborline/backend/db";
import { accessCreditRedemptionRules, premiumOffers, premiumTiers } from "@harborline/backend/schema";
import { NjcPlusCommerce } from "@/components/studio/njc-plus-commerce";
import { getStudioUser } from "@/lib/auth";
import { getNjcPlusFlags } from "@/lib/feature-flags";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";

export const metadata = { title: "NJC+ membership" };

export default async function MembershipPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const [flags, tiers, offers, rules, options] = await Promise.all([
    getNjcPlusFlags(),
    hasDatabase() ? getDb().select().from(premiumTiers).orderBy(premiumTiers.priceCents) : [],
    hasDatabase() ? getDb().select().from(premiumOffers) : [],
    hasDatabase() ? getDb().select().from(accessCreditRedemptionRules).orderBy(accessCreditRedemptionRules.costCredits) : [],
    getNjcPlusEditorOptions(),
  ]);
  const selling = flags.find((flag) => flag.key === "njc_plus_checkout")?.effective;
  return <><div className="desk-head"><div><h1>Membership</h1><p>{selling ? "Checkout is open." : "Checkout is closed, so nothing here can be bought yet."} {viewer.role === "admin" ? "" : "Only an administrator can change prices."}</p></div></div><NjcPlusCommerce tiers={tiers} offers={offers} rules={rules} contentOptions={options.content} canManage={viewer.role === "admin"} /></>;
}
