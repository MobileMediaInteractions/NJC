"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GuidedEntityMultiPicker, StudioAccountPicker, type GuidedOption } from "@/components/studio/guided-selectors";
import type { BetaBatchRow, BetaOverview, BetaTesterRow } from "@/lib/njc-plus-beta-admin";
import { betaKeyStateLabels, type BetaKeyState } from "@/lib/njc-plus-beta-keys";
import { njcPlusFeatureNames, njcPlusInvitedBetaFeatures } from "@/lib/njc-plus-features";
import type { StudioAccountSummary } from "@/lib/studio-account-types";

type NewKey = { id: string; key: string; restrictedEmail: string | null };
type Pending =
  | { kind: "pause" | "resume" | "revoke" | "extend"; tester: BetaTesterRow }
  | { kind: "withdraw-key"; id: string; label: string }
  | { kind: "withdraw-batch"; id: string; label: string; count: number };

export function NjcPlusBetaConsole({ overview, titles, inviteUrl, timeZone }: { overview: BetaOverview; titles: GuidedOption[]; inviteUrl: string; timeZone: string }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<{ name: string; keys: NewKey[] } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState("");
  const date = useMemo(() => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone }), [timeZone]);
  const day = (value: string) => date.format(new Date(value));
  const current = overview.testers.filter((tester) => tester.status !== "ended");
  const ended = overview.testers.filter((tester) => tester.status === "ended");
  const free = Math.max(0, overview.places.limit - overview.places.used);
  const outstanding = overview.batches.reduce((total, batch) => total + batch.counts.available + batch.counts.generated, 0);

  return (
    <>
      <div className="desk-head">
        <div>
          <h1>Beta access</h1>
          <p>{overview.places.used} of {overview.places.limit} places are in use. {outstanding ? `${outstanding} unused ${outstanding === 1 ? "key is" : "keys are"} still out.` : "No unused keys are out."}{outstanding > free ? " There are more unused keys than free places, so some people will be told the beta is full." : ""}</p>
        </div>
        {!creating && !issued ? <Button onClick={() => { setCreating(true); setMessage(""); }}>Make keys</Button> : null}
      </div>
      {message ? <p className="desk-notice" role="status">{message}</p> : null}

      {issued ? <IssuedKeys issued={issued} inviteUrl={inviteUrl} onDone={() => { setIssued(null); router.refresh(); }} /> : null}
      {creating ? <KeyForm titles={titles} onCancel={() => setCreating(false)} onIssued={(result) => { setCreating(false); setIssued(result); }} /> : null}

      <section className="desk-section">
        <header><h2>People testing NJC+</h2></header>
        {current.length ? (
          <div className="queue"><div className="queue__table"><table>
            <thead><tr><th scope="col">Person</th><th scope="col">Access</th><th scope="col">Joined with</th><th scope="col">Ends</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{current.map((tester) => (
              <tr key={tester.id}>
                <td><strong>{tester.person.name}</strong>{tester.person.email && tester.person.email !== tester.person.name ? <small>{tester.person.email}</small> : null}</td>
                <td>{tester.status === "paused" ? "Paused" : new Date(tester.startsAt) > new Date() ? `Starts ${day(tester.startsAt)}` : "Active"}<small>{scope(tester)}</small></td>
                <td>{tester.source}</td>
                <td>{day(tester.endsAt)}</td>
                <td><div>
                  <button type="button" onClick={() => setPending({ kind: "extend", tester })}>Change end date<span className="sr-only"> for {tester.person.name}</span></button>
                  <button type="button" onClick={() => setPending({ kind: tester.status === "paused" ? "resume" : "pause", tester })}>{tester.status === "paused" ? "Resume" : "Pause"}<span className="sr-only"> {tester.person.name}</span></button>
                  <button type="button" onClick={() => setPending({ kind: "revoke", tester })}>End access<span className="sr-only"> for {tester.person.name}</span></button>
                </div></td>
              </tr>
            ))}</tbody>
          </table></div></div>
        ) : <p className="desk-none">Nobody is testing NJC+ yet. Make a key and send it to someone to start.</p>}
        {ended.length ? <details className="desk-more"><summary>{ended.length} past {ended.length === 1 ? "tester" : "testers"}</summary><ul className="desk-list">{ended.map((tester) => <li key={tester.id}><strong>{tester.person.name}</strong><span>{tester.ending}</span><span>{tester.source}, {day(tester.startsAt)} to {day(tester.endsAt)}</span></li>)}</ul></details> : null}
      </section>

      <section className="desk-section">
        <header><h2>Keys</h2></header>
        {overview.batches.length ? overview.batches.map((batch) => <Batch key={batch.id} batch={batch} day={day} onWithdraw={setPending} />) : <p className="desk-none">No keys have been made.</p>}
      </section>

      <section className="desk-section">
        <header><h2>Recent changes</h2></header>
        {overview.history.length ? <ul className="desk-list">{overview.history.slice(0, 12).map((entry) => <li key={entry.id}><strong>{historyLabel(entry.action)}</strong><span>{day(entry.at)}</span><span>{entry.actor}{entry.reason ? `: ${entry.reason}` : ""}</span></li>)}</ul> : <p className="desk-none">Nothing has changed yet.</p>}
      </section>

      {pending ? <ConfirmChange key={`${pending.kind}-${"tester" in pending ? pending.tester.id : pending.id}`} pending={pending} onClose={() => setPending(null)} onDone={(text) => { setPending(null); setMessage(text); router.refresh(); }} /> : null}
    </>
  );
}

function Batch({ batch, day, onWithdraw }: { batch: BetaBatchRow; day: (value: string) => string; onWithdraw: (pending: Pending) => void }) {
  const unused = batch.counts.available + batch.counts.generated;
  const summary = (Object.keys(batch.counts) as BetaKeyState[]).filter((state) => batch.counts[state]).map((state) => `${batch.counts[state]} ${betaKeyStateLabels[state].toLowerCase()}`).join(", ");
  return (
    <details className="desk-more desk-batch">
      <summary><strong>{batch.name}</strong><span>{summary}</span></summary>
      <p>{batch.premiumContentIncluded ? "Opens the full catalog" : batch.titles.length ? `Opens ${batch.titles.join(", ")}` : "Opens free titles only"} for {batch.accessDays} {batch.accessDays === 1 ? "day" : "days"} after redemption. Use by {day(batch.redeemBy)}. Made by {batch.createdBy} on {day(batch.createdAt)}.</p>
      <div className="queue"><div className="queue__table"><table>
        <thead><tr><th scope="col">Key ending</th><th scope="col">State</th><th scope="col">Issued to</th><th scope="col">Used by</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{batch.keys.map((key) => (
          <tr key={key.id}>
            <td><strong>{key.hint}</strong></td><td>{betaKeyStateLabels[key.state]}</td><td>{key.restrictedTo ?? "Anyone with the key"}</td>
            <td>{key.redeemedBy ? `${key.redeemedBy.name}, ${day(key.redeemedAt!)}` : "Not used"}</td>
            <td><div>{["available", "generated"].includes(key.state) ? <button type="button" onClick={() => onWithdraw({ kind: "withdraw-key", id: key.id, label: key.hint })}>Withdraw<span className="sr-only"> key ending {key.hint}</span></button> : null}</div></td>
          </tr>
        ))}</tbody>
      </table></div></div>
      {unused > 1 ? <Button variant="outline" size="sm" onClick={() => onWithdraw({ kind: "withdraw-batch", id: batch.id, label: batch.name, count: unused })}>Withdraw all {unused} unused keys</Button> : null}
    </details>
  );
}

function KeyForm({ titles, onCancel, onIssued }: { titles: GuidedOption[]; onCancel: () => void; onIssued: (result: { name: string; keys: NewKey[] }) => void }) {
  const [name, setName] = useState("");
  const [audience, setAudience] = useState<"anyone" | "emails" | "account">("anyone");
  const [count, setCount] = useState(1);
  const [emails, setEmails] = useState("");
  const [account, setAccount] = useState<StudioAccountSummary | null>(null);
  const [catalog, setCatalog] = useState<"all" | "some">("all");
  const [contentIds, setContentIds] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([...njcPlusInvitedBetaFeatures]);
  const [branding, setBranding] = useState(false);
  const [accessDays, setAccessDays] = useState(30);
  const [activatesAt, setActivatesAt] = useState("");
  const [redeemBy, setRedeemBy] = useState(() => localDate(14));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const recipients = audience === "emails" ? [...new Set(emails.split(/[\s,;]+/).map((value) => value.trim().toLowerCase()).filter(Boolean))] : [];
  const total = audience === "emails" ? recipients.length : audience === "account" ? 1 : count;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (audience === "account" && !account) { setError("Choose the account this key is for."); return; }
    if (audience === "emails" && !recipients.length) { setError("Enter at least one email address."); return; }
    if (catalog === "some" && !contentIds.length) { setError("Choose at least one title, or include the full catalog."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/studio/njc-plus/beta-keys", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, count: total, recipients, restrictedClerkId: audience === "account" ? account?.id : null,
          featureKeys: features, premiumContentIncluded: catalog === "all", contentIds: catalog === "all" ? [] : contentIds, showMemberBranding: branding,
          accessDays, activatesAt: activatesAt ? new Date(`${activatesAt}T00:00`).toISOString() : null, redeemBy: new Date(`${redeemBy}T23:59`).toISOString(), reason,
        }),
      });
      const payload = await response.json() as { data?: { name: string; keys: NewKey[] }; error?: { message?: string } };
      if (!response.ok || !payload.data) throw new Error(payload.error?.message ?? "The keys could not be made.");
      onIssued(payload.data);
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "The keys could not be made."); setBusy(false); }
  }

  return (
    <form className="desk-section desk-form" onSubmit={(event) => void submit(event)}>
      <header><h2>Make beta keys</h2></header>
      <div className="desk-form__grid">
        <label className="desk-field"><span>Name for this group</span><input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Spring reviewers" /></label>
        <label className="desk-field"><span>Who can use them</span><select value={audience} onChange={(event) => setAudience(event.target.value as typeof audience)}><option value="anyone">Anyone with a key</option><option value="emails">Specific email addresses</option><option value="account">One existing account</option></select></label>
        {audience === "anyone" ? <label className="desk-field"><span>How many</span><input type="number" required min={1} max={100} value={count} onChange={(event) => setCount(Number(event.target.value))} /></label> : null}
        {audience === "emails" ? <label className="desk-field is-wide"><span>Email addresses</span><textarea rows={4} value={emails} onChange={(event) => setEmails(event.target.value)} /><small>One key is made for each address. It only works for an account with that verified email. Nothing is sent from here.</small></label> : null}
        {audience === "account" ? <div className="desk-field is-wide"><span>Account</span><StudioAccountPicker value={account} onChange={setAccount} /></div> : null}
        <label className="desk-field"><span>Catalog</span><select value={catalog} onChange={(event) => setCatalog(event.target.value as typeof catalog)}><option value="all">Everything on NJC+</option><option value="some">Selected titles</option></select></label>
        {catalog === "some" ? <div className="desk-field is-wide"><span>Titles</span><GuidedEntityMultiPicker label="Titles" values={contentIds} options={titles} onChange={setContentIds} placeholder="Choose titles" /></div> : null}
        <label className="desk-field"><span>Access lasts, in days</span><input type="number" required min={1} max={365} value={accessDays} onChange={(event) => setAccessDays(Number(event.target.value))} /><small>Counted from the moment a key is used.</small></label>
        <label className="desk-field"><span>Keys must be used by</span><input type="date" required value={redeemBy} onChange={(event) => setRedeemBy(event.target.value)} /></label>
        <label className="desk-field"><span>Keys start working on</span><input type="date" value={activatesAt} onChange={(event) => setActivatesAt(event.target.value)} /><small>Leave empty to start now.</small></label>
        <fieldset className="desk-field is-wide"><legend>Parts of NJC+ they can use</legend><div className="desk-checks">{njcPlusInvitedBetaFeatures.map((feature) => <label key={feature}><input type="checkbox" checked={features.includes(feature)} onChange={(event) => setFeatures((list) => event.target.checked ? [...list, feature] : list.filter((item) => item !== feature))} /> {njcPlusFeatureNames[feature]}</label>)}</div></fieldset>
        <label className="desk-check is-wide"><input type="checkbox" checked={branding} onChange={(event) => setBranding(event.target.checked)} /> Show member styling to these testers. It does not make them members.</label>
        <label className="desk-field is-wide"><span>Reason</span><input required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /><small>Kept in the audit log.</small></label>
      </div>
      {error ? <p className="desk-notice" data-tone="error" role="alert">{error}</p> : null}
      <div className="desk-actions"><Button type="submit" disabled={busy || !features.length || !total}>{busy ? "Making keys" : `Make ${total || ""} ${total === 1 ? "key" : "keys"}`}</Button><Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button></div>
    </form>
  );
}

function IssuedKeys({ issued, inviteUrl, onDone }: { issued: { name: string; keys: NewKey[] }; inviteUrl: string; onDone: () => void }) {
  const [copied, setCopied] = useState("");
  const [saved, setSaved] = useState(false);
  // The key sits after the # so browsers never send it to a server.
  const link = (key: string) => `${inviteUrl}#key=${key}`;
  useEffect(() => {
    if (saved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);
  async function copy(text: string, id: string) {
    try { await navigator.clipboard.writeText(text); setCopied(id); setSaved(true); } catch { setCopied("failed"); }
  }
  function download() {
    const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = [["Issued to", "Key", "Invitation link"], ...issued.keys.map((item) => [item.restrictedEmail ?? "", item.key, link(item.key)])].map((row) => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `njc-plus-beta-keys-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click();
    URL.revokeObjectURL(url); setSaved(true);
  }
  return (
    <section className="desk-section desk-issued" aria-labelledby="issued-heading">
      <header><h2 id="issued-heading">{issued.keys.length === 1 ? "Your new key" : `Your ${issued.keys.length} new keys`} for {issued.name}</h2></header>
      <p className="desk-notice">Copy or download {issued.keys.length === 1 ? "it" : "them"} now. Only a fingerprint is kept, so {issued.keys.length === 1 ? "this key" : "these keys"} can never be shown again.</p>
      <ul className="desk-list">{issued.keys.map((item) => <li key={item.id}><code>{item.key}</code><span><button type="button" onClick={() => void copy(item.key, item.id)}>{copied === item.id ? "Copied" : "Copy key"}</button> <button type="button" onClick={() => void copy(link(item.key), `${item.id}-link`)}>{copied === `${item.id}-link` ? "Copied" : "Copy invitation link"}</button></span>{item.restrictedEmail ? <span>For {item.restrictedEmail}</span> : null}</li>)}</ul>
      <p role="status" className="sr-only">{copied === "failed" ? "Copying was blocked by the browser" : copied ? "Copied" : ""}</p>
      {copied === "failed" ? <p className="desk-notice" data-tone="error">Your browser blocked copying. Select the key and copy it, or download the file.</p> : null}
      <div className="desk-actions"><Button onClick={download}>Download as a spreadsheet</Button><Button variant="outline" onClick={() => void copy(issued.keys.map((item) => item.key).join("\n"), "all")}>{copied === "all" ? "Copied" : "Copy all keys"}</Button><Button variant="outline" onClick={onDone} disabled={!saved}>I’ve saved {issued.keys.length === 1 ? "it" : "them"}</Button></div>
    </section>
  );
}

function ConfirmChange({ pending, onClose, onDone }: { pending: Pending; onClose: () => void; onDone: (message: string) => void }) {
  const [reason, setReason] = useState("");
  const [endsOn, setEndsOn] = useState(() => pending.kind === "extend" ? pending.tester.endsAt.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = describe(pending);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const keys = pending.kind === "withdraw-key" || pending.kind === "withdraw-batch";
    const body = pending.kind === "withdraw-key" ? { action: "revoke", keyId: pending.id, reason }
      : pending.kind === "withdraw-batch" ? { action: "revoke", batchId: pending.id, reason }
        : pending.kind === "extend" ? {
            action: "update_invited_beta", grantId: pending.tester.id, featureKeys: pending.tester.featureKeys, premiumContentIncluded: pending.tester.premiumContentIncluded,
            contentIds: pending.tester.contentIds, showMemberBranding: pending.tester.showMemberBranding, startsAt: pending.tester.startsAt, endsAt: new Date(`${endsOn}T23:59`).toISOString(), reason,
          }
          : { action: `${pending.kind}_invited_beta`, grantId: pending.tester.id, reason };
    try {
      const response = await fetch(keys ? "/api/v1/studio/njc-plus/beta-keys" : "/api/v1/studio/njc-plus/access", { method: keys ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "The change was not saved.");
      onDone(copy.done);
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "The change was not saved."); setBusy(false); }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          <DialogHeader><DialogTitle>{copy.title}</DialogTitle><DialogDescription>{copy.body}</DialogDescription></DialogHeader>
          {pending.kind === "extend" ? <label className="desk-field"><span>Access ends on</span><input type="date" required value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label> : null}
          <label className="desk-field"><span>Reason</span><input required minLength={8} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /><small>At least 8 characters. Kept in the audit log.</small></label>
          {error ? <p className="desk-notice" data-tone="error" role="alert">{error}</p> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant={copy.destructive ? "destructive" : "default"} disabled={busy}>{busy ? "Saving" : copy.action}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function describe(pending: Pending) {
  if (pending.kind === "withdraw-key") return { title: "Withdraw this key?", body: `The key ending ${pending.label} will stop working. This cannot be undone.`, action: "Withdraw key", done: "The key was withdrawn.", destructive: true };
  if (pending.kind === "withdraw-batch") return { title: `Withdraw ${pending.count} unused keys?`, body: `Unused keys in “${pending.label}” will stop working. People who already used one keep their access.`, action: "Withdraw keys", done: "The unused keys were withdrawn.", destructive: true };
  const name = pending.tester.person.name;
  if (pending.kind === "extend") return { title: "Change end date", body: `Choose when beta access ends for ${name}. It can last up to a year in total.`, action: "Save end date", done: `The end date for ${name} was changed.`, destructive: false };
  if (pending.kind === "pause") return { title: "Pause access?", body: `${name} keeps their place but cannot open NJC+ until you resume.`, action: "Pause access", done: `Access for ${name} is paused.`, destructive: false };
  if (pending.kind === "resume") return { title: "Resume access?", body: `${name} will be able to open NJC+ again.`, action: "Resume access", done: `Access for ${name} has resumed.`, destructive: false };
  return { title: "End access?", body: `${name} loses beta access now and their place is freed. To bring them back, invite them again.`, action: "End access", done: `Access for ${name} has ended.`, destructive: true };
}

function scope(tester: BetaTesterRow) {
  return tester.premiumContentIncluded ? "Full catalog" : tester.contentIds.length ? `${tester.contentIds.length} selected ${tester.contentIds.length === 1 ? "title" : "titles"}` : "Free titles only";
}
function historyLabel(action: string) {
  return ({ "beta_keys.created": "Keys made", "beta_keys.revoked": "Keys withdrawn", "invited_beta.granted": "Access granted", "invited_beta.updated": "Access changed", "invited_beta.pause": "Access paused", "invited_beta.resume": "Access resumed", "invited_beta.revoke": "Access ended" } as Record<string, string>)[action] ?? action.replaceAll(/[._]/g, " ");
}
function localDate(days: number) {
  const value = new Date(); value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}
