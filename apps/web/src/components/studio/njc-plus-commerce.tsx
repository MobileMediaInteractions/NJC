"use client";

import { useState } from "react";
import type { accessCreditRedemptionRules, premiumOffers, premiumTiers } from "@harborline/backend/schema";
import { Check, DateInput, Field, NoticeLine, NumberInput, useStudioRequest } from "@/components/studio/desk-form";
import { EditableList } from "@/components/studio/editable-list";
import { GuidedEntityPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import { Button } from "@/components/ui/button";

type Tier = typeof premiumTiers.$inferSelect; type Offer = typeof premiumOffers.$inferSelect; type Rule = typeof accessCreditRedemptionRules.$inferSelect;
type Draft<T> = Omit<T, "id" | "createdAt" | "updatedAt" | "startsAt" | "endsAt"> & { id?: string; startsAt?: string | null; endsAt?: string | null };
const endpoint = "/api/v1/studio/njc-plus/commerce";
const benefitNames: Record<string, string> = { days: "Days of membership", weeks: "Weeks of membership", months: "Months of membership", tier_upgrade: "Move to a tier", content_unlock: "Open one title", rental: "Rent one title, in hours" };
const money = (cents: number, currency = "usd") => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
const per: Record<string, string> = { day: "a day", week: "a week", month: "a month", year: "a year", one_time: "once" };

export function NjcPlusCommerce({ tiers: initialTiers, offers: initialOffers, rules: initialRules, contentOptions, canManage }: { tiers: Tier[]; offers: Offer[]; rules: Rule[]; contentOptions: GuidedOption[]; canManage: boolean }) {
  const [tiers, setTiers] = useState(initialTiers); const [offers, setOffers] = useState(initialOffers); const [rules, setRules] = useState(initialRules);
  const [tier, setTier] = useState<Draft<Tier> | null>(null); const [offer, setOffer] = useState<Draft<Offer> | null>(null); const [rule, setRule] = useState<Draft<Rule> | null>(null);
  const { busy, notice, send } = useStudioRequest();
  const tierOptions = tiers.map((item) => ({ value: item.id, label: item.name, description: item.description }));
  const put = <T extends { id: string }>(list: T[], item: T) => [...list.filter((entry) => entry.id !== item.id), item];

  async function saveTier() { const saved = await send<Tier>(endpoint, { resource: "tier", ...tier }, "Tier saved."); if (saved) { setTiers(put(tiers, saved)); setTier(null); } }
  async function saveOffer() { const saved = await send<Offer>(endpoint, { resource: "offer", ...offer }, "Offer saved."); if (saved) { setOffers(put(offers, saved)); setOffer(null); } }
  async function saveRule() { const saved = await send<Rule>(endpoint, { resource: "credit_rule", ...rule }, "Credit rule saved."); if (saved) { setRules(put(rules, saved)); setRule(null); } }

  return (
    <div className="title-editor__form">
      <NoticeLine notice={notice} />
      <section className="desk-section">
        <header><h2>Tiers</h2></header>
        {tiers.length ? <ul className="desk-list">{tiers.map((item) => <li key={item.id}><strong>{item.name}</strong>{canManage ? <button type="button" onClick={() => setTier({ ...item, startsAt: null, endsAt: null })}>Edit<span className="sr-only"> {item.name}</span></button> : null}<span>{money(item.priceCents, item.currency)} {per[item.interval] ?? item.interval}, {item.available ? item.visible ? "on sale" : "available but not shown" : "not on sale"}</span></li>)}</ul> : <p className="desk-none">No tiers have been set up. Checkout stays closed until one exists and is turned on.</p>}
        {canManage && !tier ? <Button variant="outline" onClick={() => setTier({ slug: "", name: "", description: "", priceCents: 0, currency: "usd", interval: "month", benefits: [], capabilities: ["njc_plus"], trialEligible: false, accessCreditEligible: false, available: false, visible: false, providerPriceId: "" } as unknown as Draft<Tier>)}>Add a tier</Button> : null}
        {tier ? (
          <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void saveTier(); }}>
            <div className="desk-form__grid">
              <Field label="Name"><input required minLength={2} maxLength={100} value={tier.name} onChange={(event) => setTier({ ...tier, name: event.target.value, slug: tier.id ? tier.slug : slugify(event.target.value) })} /></Field>
              <Field label="Address name" hint="Used in links. Avoid changing it later."><input required value={tier.slug} onChange={(event) => setTier({ ...tier, slug: slugify(event.target.value) })} /></Field>
              <Field label="Price in dollars"><NumberInput step="0.01" value={tier.priceCents / 100} onChange={(value) => setTier({ ...tier, priceCents: Math.round((value ?? 0) * 100) })} /></Field>
              <Field label="Charged"><select value={tier.interval} onChange={(event) => setTier({ ...tier, interval: event.target.value })}>{Object.entries({ month: "Every month", year: "Every year", week: "Every week", day: "Every day", one_time: "Once" }).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
              <Field label="Description" wide><input maxLength={500} value={tier.description} onChange={(event) => setTier({ ...tier, description: event.target.value })} /></Field>
              <div className="desk-field is-wide"><span>What members get</span><EditableList values={tier.benefits} onChange={(benefits) => setTier({ ...tier, benefits })} placeholder="Add a benefit" /></div>
              <Field label="Stripe price ID" hint="From the recurring price in Stripe. Checkout can’t start without it." wide><input value={tier.providerPriceId ?? ""} onChange={(event) => setTier({ ...tier, providerPriceId: event.target.value })} /></Field>
              <div className="desk-checks is-wide"><Check label="On sale" checked={tier.available} onChange={(available) => setTier({ ...tier, available })} /><Check label="Shown on the membership page" checked={tier.visible} onChange={(visible) => setTier({ ...tier, visible })} /><Check label="Can start with a trial" checked={tier.trialEligible} onChange={(trialEligible) => setTier({ ...tier, trialEligible })} /><Check label="Accepts credits" checked={tier.accessCreditEligible} onChange={(accessCreditEligible) => setTier({ ...tier, accessCreditEligible })} /></div>
            </div>
            <Buttons busy={busy} label="Save tier" onCancel={() => setTier(null)} />
          </form>
        ) : null}
      </section>

      <section className="desk-section">
        <header><h2>Trials and offers</h2></header>
        {offers.length ? <ul className="desk-list">{offers.map((item) => <li key={item.id}><strong>{item.name}</strong>{canManage ? <button type="button" onClick={() => setOffer({ ...item, startsAt: iso(item.startsAt), endsAt: iso(item.endsAt) })}>Edit<span className="sr-only"> {item.name}</span></button> : null}<span>{money(item.priceCents)} for {item.durationDays} {item.durationDays === 1 ? "day" : "days"}, {item.active ? "on" : "off"}</span></li>)}</ul> : <p className="desk-none">No offers have been set up.</p>}
        {canManage && !offer ? tiers.length ? <Button variant="outline" onClick={() => setOffer({ slug: "", tierId: tiers[0]!.id, name: "", promotionalText: "", priceCents: 0, durationDays: 7, active: false, perUserLimit: 1, paymentRequired: true, autoRenews: true, renewalPriceCents: null, providerPriceId: "", startsAt: null, endsAt: null } as unknown as Draft<Offer>)}>Add an offer</Button> : <p className="composer__hint">Add a tier first. Every offer leads into one.</p> : null}
        {offer ? (
          <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void saveOffer(); }}>
            <div className="desk-form__grid">
              <Field label="Name"><input required minLength={2} maxLength={120} value={offer.name} onChange={(event) => setOffer({ ...offer, name: event.target.value, slug: offer.id ? offer.slug : slugify(event.target.value) })} /></Field>
              <div className="desk-field"><span>Leads into</span><GuidedEntityPicker label="Tier" value={offer.tierId} options={tierOptions} onChange={(tierId) => tierId && setOffer({ ...offer, tierId })} allowClear={false} /></div>
              <Field label="Price in dollars"><NumberInput step="0.01" value={offer.priceCents / 100} onChange={(value) => setOffer({ ...offer, priceCents: Math.round((value ?? 0) * 100) })} /></Field>
              <Field label="Lasts, in days"><NumberInput value={offer.durationDays} onChange={(value) => setOffer({ ...offer, durationDays: value ?? 1 })} /></Field>
              <Field label="Wording people see" hint="Say what happens when it ends." wide><input maxLength={500} value={offer.promotionalText} onChange={(event) => setOffer({ ...offer, promotionalText: event.target.value })} /></Field>
              <Field label="Starts"><DateInput value={offer.startsAt} onChange={(startsAt) => setOffer({ ...offer, startsAt })} /></Field>
              <Field label="Ends"><DateInput value={offer.endsAt} onChange={(endsAt) => setOffer({ ...offer, endsAt })} /></Field>
              <Field label="Times one person can use it"><NumberInput value={offer.perUserLimit} onChange={(value) => setOffer({ ...offer, perUserLimit: value ?? 1 })} /></Field>
              <Field label="Stripe price ID"><input value={offer.providerPriceId ?? ""} onChange={(event) => setOffer({ ...offer, providerPriceId: event.target.value })} /></Field>
              <div className="desk-checks is-wide"><Check label="On" checked={offer.active} onChange={(active) => setOffer({ ...offer, active })} /><Check label="Becomes a paid membership when it ends" checked={offer.autoRenews} onChange={(autoRenews) => setOffer({ ...offer, autoRenews })} /><Check label="Needs a payment method" checked={offer.paymentRequired} onChange={(paymentRequired) => setOffer({ ...offer, paymentRequired })} /></div>
            </div>
            <Buttons busy={busy} label="Save offer" onCancel={() => setOffer(null)} />
          </form>
        ) : null}
      </section>

      <section className="desk-section">
        <header><h2>What credits buy</h2></header>
        {rules.length ? <ul className="desk-list">{rules.map((item) => <li key={item.id}><strong>{item.name}</strong>{canManage ? <button type="button" onClick={() => setRule({ ...item, startsAt: iso(item.startsAt), endsAt: iso(item.endsAt) })}>Edit<span className="sr-only"> {item.name}</span></button> : null}<span>{item.costCredits} {item.costCredits === 1 ? "credit" : "credits"}: {benefitNames[item.benefitType]?.toLowerCase() ?? item.benefitType}{item.benefitValue ? `, ${item.benefitValue}` : ""}. {item.active ? "On" : "Off"}</span></li>)}</ul> : <p className="desk-none">Credits can’t be spent on anything yet.</p>}
        {canManage && !rule ? <Button variant="outline" onClick={() => setRule({ name: "", active: false, costCredits: 100, benefitType: "days", benefitValue: 1, tierId: null, contentId: null, startsAt: null, endsAt: null } as unknown as Draft<Rule>)}>Add something to buy</Button> : null}
        {rule ? (
          <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void saveRule(); }}>
            <div className="desk-form__grid">
              <Field label="Name"><input required minLength={2} maxLength={120} value={rule.name} onChange={(event) => setRule({ ...rule, name: event.target.value })} /></Field>
              <Field label="Cost in credits"><NumberInput value={rule.costCredits} onChange={(value) => setRule({ ...rule, costCredits: value ?? 1 })} /></Field>
              <Field label="Gives"><select value={rule.benefitType} onChange={(event) => { const benefitType = event.target.value; setRule({ ...rule, benefitType, tierId: benefitType === "tier_upgrade" ? rule.tierId : null, contentId: ["content_unlock", "rental"].includes(benefitType) ? rule.contentId : null }); }}>{Object.entries(benefitNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
              {["days", "weeks", "months", "rental"].includes(rule.benefitType) ? <Field label="How many"><NumberInput value={rule.benefitValue} onChange={(benefitValue) => setRule({ ...rule, benefitValue })} /></Field> : null}
              {rule.benefitType === "tier_upgrade" ? <div className="desk-field"><span>Tier</span><GuidedEntityPicker label="Tier" value={rule.tierId} options={tierOptions} onChange={(tierId) => setRule({ ...rule, tierId })} allowClear={false} /></div> : null}
              {["content_unlock", "rental"].includes(rule.benefitType) ? <div className="desk-field"><span>Title</span><GuidedEntityPicker label="Title" value={rule.contentId} options={contentOptions} onChange={(contentId) => setRule({ ...rule, contentId })} allowClear={false} /></div> : null}
              <div className="desk-checks is-wide"><Check label="On" checked={rule.active} onChange={(active) => setRule({ ...rule, active })} /></div>
            </div>
            <Buttons busy={busy} label="Save" onCancel={() => setRule(null)} />
          </form>
        ) : null}
      </section>
    </div>
  );
}

function Buttons({ busy, label, onCancel }: { busy: boolean; label: string; onCancel: () => void }) {
  return <div className="desk-actions"><Button type="submit" disabled={busy}>{busy ? "Saving" : label}</Button><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button></div>;
}
function iso(value: Date | string | null) { return value ? new Date(value).toISOString() : null; }
function slugify(value: string) { return value.toLowerCase().trim().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80); }
