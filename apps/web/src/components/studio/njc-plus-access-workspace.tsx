"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Choice, DateInput, Field, NoticeLine, NumberInput, useStudioRequest } from "@/components/studio/desk-form";
import { GuidedEntityMultiPicker, GuidedEntityPicker, StudioAccountPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import { Button } from "@/components/ui/button";
import { njcPlusFeatureNames, njcPlusInvitedBetaFeatures } from "@/lib/njc-plus-features";
import type { StudioAccountSummary } from "@/lib/studio-account-types";

type Entitlement = { id: string; scopeType: string; scopeId: string; sourceType: string; status: string; startsAt: string; endsAt: string | null };
type BetaGrant = { id: string; status: string; premiumContentIncluded: boolean; contentIds: string[]; startsAt: string; endsAt: string; reason: string };
type LedgerEntry = { id: string; amount: number; transactionType: string; reason: string; createdAt: string };
type AccountAccess = { entitlements: Entitlement[]; betaGrants: BetaGrant[]; ledger: LedgerEntry[]; balance: number | null; betaCapacity: { used: number; limit: number } };
type Pending = { action: string; id: string; label: string; endsAt?: string | null };
const endpoint = "/api/v1/studio/njc-plus/access";
const sources: Record<string, string> = { manual: "Given by staff", trial: "Trial", promotion: "Promotion", complimentary: "Complimentary", subscription: "Membership", purchase: "Purchase", credits: "Credits", rental: "Rental" };
const creditKinds: Record<string, string> = { grant: "Added", deduction: "Removed", expiration: "Expired", refund: "Refunded", correction: "Correction", reversal: "Reversed", redemption: "Spent" };
const states: Record<string, string> = { active: "Active", paused: "Paused", revoked: "Ended", expired: "Ended", converted: "Became a membership" };

export function NjcPlusAccessWorkspace({ mode, tierOptions = [], contentOptions = [] }: { mode: "access" | "credits"; tierOptions?: GuidedOption[]; contentOptions?: GuidedOption[] }) {
  const [account, setAccount] = useState<StudioAccountSummary | null>(null);
  const [data, setData] = useState<AccountAccess | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const { busy, notice, setNotice, send } = useStudioRequest();
  const accountId = account?.id;

  const load = useCallback(async (id: string) => {
    setFailed(false);
    try {
      const response = await fetch(`${endpoint}?userClerkId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const payload = await response.json() as { data?: AccountAccess };
      if (!response.ok || !payload.data) throw new Error("load");
      setData(payload.data);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { if (!accountId) return; const timer = window.setTimeout(() => void load(accountId), 0); return () => window.clearTimeout(timer); }, [accountId, load]);

  async function act(body: Record<string, unknown>, success: string) {
    const done = await send(endpoint, body, success);
    if (done && accountId) { setPending(null); await load(accountId); }
    return Boolean(done);
  }
  const scope = (row: Entitlement) => row.scopeType === "product" ? "Everything on NJC+" : (row.scopeType === "tier" ? tierOptions : contentOptions).find((option) => option.value === row.scopeId)?.label ?? (row.scopeType === "tier" ? "A tier no longer offered" : "A title no longer in the library");

  return (
    <div className="title-editor__form">
      <div className="desk-field"><span>Whose account?</span><StudioAccountPicker value={account} onChange={(next) => { setAccount(next); setData(null); setPending(null); setNotice(null); }} /></div>
      <NoticeLine notice={notice} />
      {failed ? <p className="desk-notice" data-tone="error" role="alert">This account’s access could not be loaded. <button type="button" onClick={() => accountId && void load(accountId)}>Try again</button></p> : null}
      {account && !data && !failed ? <p className="desk-none" role="status">Loading</p> : null}
      {account && data && mode === "access" ? (
        <>
          <section className="desk-section">
            <header><h2>What {account.displayName} can open</h2></header>
            {data.entitlements.length || data.betaGrants.length ? (
              <ul className="desk-list">
                {data.betaGrants.map((grant) => <li key={grant.id}><strong>Beta tester</strong><a href="/studio/njc-plus/beta">Manage in Beta access</a><span>{states[grant.status] ?? grant.status}, {day(grant.startsAt)} to {day(grant.endsAt)}</span></li>)}
                {data.entitlements.map((row) => (
                  <li key={row.id}>
                    <strong>{scope(row)}</strong>
                    {["active", "paused"].includes(row.status) ? <span className="composer__order"><button type="button" onClick={() => setPending({ action: "adjust_access", id: row.id, label: "Change the end date", endsAt: row.endsAt })}>Change end</button><button type="button" onClick={() => setPending(row.status === "active" ? { action: "pause_access", id: row.id, label: "Pause access" } : { action: "resume_access", id: row.id, label: "Resume access" })}>{row.status === "active" ? "Pause" : "Resume"}</button><button type="button" onClick={() => setPending({ action: "revoke_access", id: row.id, label: "End access" })}>End</button></span> : null}
                    <span>{sources[row.sourceType] ?? "Other"}, {(states[row.status] ?? row.status).toLowerCase()}, {row.endsAt ? `until ${day(row.endsAt)}` : "no end date"}</span>
                    {pending?.id === row.id ? <ReasonForm pending={pending} busy={busy} onCancel={() => setPending(null)} onConfirm={(reason, endsAt) => void act({ action: pending.action, entitlementId: row.id, reason, ...(pending.action === "adjust_access" ? { endsAt } : {}) }, "Access changed.")} /> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="desk-none">Nothing yet beyond free titles.</p>}
          </section>
          <GrantForm key={`${account.id}-${data.entitlements.length}-${data.betaGrants.length}`} account={account} tierOptions={tierOptions} contentOptions={contentOptions} places={data.betaCapacity} busy={busy} onSubmit={act} />
        </>
      ) : null}
      {account && data && mode === "credits" ? <Credits key={`${account.id}-${data.ledger.length}`} account={account} data={data} busy={busy} onSubmit={act} /> : null}
    </div>
  );
}

function ReasonForm({ pending, busy, onCancel, onConfirm }: { pending: Pending; busy: boolean; onCancel: () => void; onConfirm: (reason: string, endsAt: string | null) => void }) {
  const [reason, setReason] = useState("");
  const [endsAt, setEndsAt] = useState(pending.endsAt ?? null);
  return (
    <form className="desk-dialog" onSubmit={(event) => { event.preventDefault(); onConfirm(reason, endsAt); }}>
      {pending.action === "adjust_access" ? <Field label="New end" hint="Leave empty for no end date."><DateInput value={endsAt} onChange={setEndsAt} /></Field> : null}
      <Field label="Why? Kept in the NJC+ history."><input autoFocus required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
      <div className="desk-actions"><Button type="submit" size="sm" disabled={busy}>{pending.label}</Button><Button type="button" size="sm" variant="outline" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}

function GrantForm({ account, tierOptions, contentOptions, places, busy, onSubmit }: { account: StudioAccountSummary; tierOptions: GuidedOption[]; contentOptions: GuidedOption[]; places: { used: number; limit: number }; busy: boolean; onSubmit: (body: Record<string, unknown>, success: string) => Promise<boolean> }) {
  const [kind, setKind] = useState("complimentary");
  const [scopeType, setScopeType] = useState("product");
  const [scopeId, setScopeId] = useState<string | null>(null);
  const [contentIds, setContentIds] = useState<string[]>([]);
  const [everything, setEverything] = useState(true);
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const beta = kind === "beta";
  const ready = reason.trim().length >= 8 && (beta ? Boolean(endsAt) && (everything || contentIds.length > 0) : scopeType === "product" || Boolean(scopeId));
  function submit(event: React.FormEvent) {
    event.preventDefault();
    void onSubmit(beta
      ? { action: "grant_invited_beta", userClerkId: account.id, featureKeys: [...njcPlusInvitedBetaFeatures], premiumContentIncluded: everything, contentIds: everything ? [] : contentIds, showMemberBranding: false, startsAt: new Date().toISOString(), endsAt, reason }
      : { action: "grant_access", userClerkId: account.id, scopeType, scopeId: scopeType === "product" ? "njc_plus" : scopeId, sourceType: kind, endsAt, reason }, `${account.displayName} now has access.`);
  }
  return (
    <section className="desk-section">
      <header><h2>Give access</h2></header>
      <form className="desk-form" onSubmit={submit}>
        <div className="composer__choices"><Choice name="grant" value={kind} onChange={setKind} options={[{ value: "complimentary", label: "Complimentary", detail: "Free membership or a free title" }, { value: "promotion", label: "Promotion", detail: "Part of a campaign" }, { value: "manual", label: "Other reason", detail: "Such as fixing a problem" }, { value: "beta", label: "Beta tester", detail: `${Math.max(0, places.limit - places.used)} of ${places.limit} places free` }]} /></div>
        <div className="desk-form__grid">
          {beta ? (
            <div className="is-wide"><Check label="Full catalog" checked={everything} onChange={setEverything} />{everything ? null : <GuidedEntityMultiPicker label="Titles" values={contentIds} options={contentOptions} onChange={setContentIds} placeholder="Choose titles" />}<p className="composer__hint">Includes {njcPlusInvitedBetaFeatures.map((key) => njcPlusFeatureNames[key].toLowerCase()).join(", ")}.</p></div>
          ) : (
            <>
              <Field label="Opens"><select value={scopeType} onChange={(event) => { setScopeType(event.target.value); setScopeId(null); }}><option value="product">Everything on NJC+</option>{tierOptions.length ? <option value="tier">One tier</option> : null}<option value="content">One title</option></select></Field>
              {scopeType !== "product" ? <div className="desk-field"><span>{scopeType === "tier" ? "Tier" : "Title"}</span><GuidedEntityPicker label={scopeType === "tier" ? "Tier" : "Title"} value={scopeId} options={scopeType === "tier" ? tierOptions : contentOptions} onChange={setScopeId} allowClear={false} /></div> : null}
            </>
          )}
          <Field label="Ends" hint={beta ? "Within one year." : "Leave empty for no end date."}><DateInput value={endsAt} onChange={setEndsAt} /></Field>
          <Field label="Why? Kept in the NJC+ history." wide><input required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
        </div>
        <div className="desk-actions"><Button type="submit" disabled={!ready || busy}>Give access</Button></div>
      </form>
    </section>
  );
}

function Credits({ account, data, busy, onSubmit }: { account: StudioAccountSummary; data: AccountAccess; busy: boolean; onSubmit: (body: Record<string, unknown>, success: string) => Promise<boolean> }) {
  const [kind, setKind] = useState("grant");
  const [amount, setAmount] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  // One key per form, so a repeated click cannot record the same credits twice.
  const [key] = useState(() => crypto.randomUUID());
  const adds = ["grant", "refund"].includes(kind);
  const [negative, setNegative] = useState(false);
  const signed = (amount ?? 0) * (adds ? 1 : kind === "deduction" ? -1 : negative ? -1 : 1);
  return (
    <>
      <section className="desk-section">
        <header><h2>{data.balance ?? 0} {data.balance === 1 ? "credit" : "credits"}</h2></header>
        {data.ledger.length ? <ul className="desk-list">{data.ledger.map((entry) => <li key={entry.id}><strong>{creditKinds[entry.transactionType] ?? entry.transactionType}</strong><span>{entry.amount > 0 ? `+${entry.amount}` : entry.amount}</span><span>{day(entry.createdAt)}: {entry.reason}</span></li>)}</ul> : <p className="desk-none">{account.displayName} has never had credits.</p>}
      </section>
      <section className="desk-section">
        <header><h2>Change the balance</h2></header>
        <form className="desk-form" onSubmit={(event) => { event.preventDefault(); void onSubmit({ action: "credit_transaction", userClerkId: account.id, amount: signed, transactionType: kind, reason, idempotencyKey: key, expiresAt: adds ? expiresAt : null }, "Balance changed."); }}>
          <div className="desk-form__grid">
            <Field label="Change"><select value={kind} onChange={(event) => setKind(event.target.value)}><option value="grant">Add credits</option><option value="deduction">Remove credits</option><option value="refund">Refund credits</option><option value="correction">Correct a mistake</option></select></Field>
            <Field label="Credits"><NumberInput value={amount} onChange={(value) => setAmount(value === null ? null : Math.round(value))} /></Field>
            {kind === "correction" ? <div className="desk-checks is-wide"><Check label="This correction takes credits away" checked={negative} onChange={setNegative} /></div> : null}
            {adds ? <Field label="They expire" hint="Leave empty if they don’t."><DateInput value={expiresAt} onChange={setExpiresAt} /></Field> : null}
            <Field label="Why? Kept in the NJC+ history." wide><input required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
          </div>
          <p className="composer__hint">{amount ? `New balance: ${(data.balance ?? 0) + signed}. Entries can’t be edited afterwards.` : "Entries can’t be edited afterwards."}</p>
          <div className="desk-actions"><Button type="submit" disabled={busy || !amount || reason.trim().length < 8}>Record change</Button></div>
        </form>
      </section>
    </>
  );
}

function day(value: string) { return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(value)); }
