"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SwitchAccount } from "@/components/njc-plus/switch-account";
import { njcPlusFeatureNames, type NjcPlusInvitedBetaFeature } from "@/lib/njc-plus-features";

type Offer = { featureKeys: string[]; premiumContentIncluded: boolean; titles: string[]; accessDays: number; redeemBy: string };
type Step = { name: "enter" } | { name: "checking" } | { name: "offer"; offer: Offer } | { name: "joining"; offer: Offer } | { name: "done"; endsAt: string };

const held = "njc-plus-invite";
const holdMs = 30 * 60_000;

/** Keeps a key through sign-in, in this tab only and for half an hour at most. */
function holdKey(key: string) { try { sessionStorage.setItem(held, JSON.stringify({ key, until: Date.now() + holdMs })); } catch { /* Private windows may refuse; the key can be typed again. */ } }
function takeKey() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(held) ?? "null") as { key: string; until: number } | null;
    if (stored && stored.until > Date.now()) return stored.key;
    sessionStorage.removeItem(held);
  } catch { /* Nothing usable was stored. */ }
  return null;
}
function dropKey() { try { sessionStorage.removeItem(held); } catch { /* Nothing to clear. */ } }

export function InviteFlow({ account, unverified, hasAccess, timeZone }: { account: { name: string; email: string } | null; unverified: boolean; hasAccess: boolean; timeZone: string }) {
  const [key, setKey] = useState("");
  const [step, setStep] = useState<Step>({ name: "enter" });
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  const signInUrl = "/sign-in?redirect_url=/plus/invite";
  const date = (value: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone }).format(new Date(value));

  const ask = useCallback(async (action: "check" | "redeem", value: string) => {
    const response = await fetch("/api/v1/plus/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, key: value }), cache: "no-store", referrerPolicy: "no-referrer" }).catch(() => null);
    if (!response) throw new Error("You seem to be offline. Your key has not been used; reconnect and try again.");
    const payload = await response.json().catch(() => null) as { data?: { offer?: Offer; endsAt?: string }; error?: { message?: string } } | null;
    if (!response.ok || !payload?.data) throw new Error(payload?.error?.message ?? "Something went wrong and your key was not used. Try again.");
    return payload.data;
  }, []);

  const check = useCallback(async (value: string) => {
    if (!value.trim()) { setError("Enter the key from your invitation."); return; }
    setError(""); setStep({ name: "checking" });
    try { setStep({ name: "offer", offer: (await ask("check", value)).offer! }); }
    catch (problem) { setError(problem instanceof Error ? problem.message : "Try again."); setStep({ name: "enter" }); }
  }, [ask]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const fromLink = new URLSearchParams(window.location.hash.slice(1)).get("key");
    // Clear the address bar at once so the key is not left in history or a screenshot.
    if (fromLink) window.history.replaceState(null, "", window.location.pathname);
    const value = fromLink ?? takeKey();
    if (!value) return;
    queueMicrotask(() => {
      setKey(value);
      if (account) { dropKey(); if (!hasAccess) void check(value); } else holdKey(value);
    });
  }, [account, check, hasAccess]);

  useEffect(() => { if (step.name === "offer" || step.name === "done") heading.current?.focus(); }, [step.name]);

  async function join(offer: Offer) {
    setError(""); setStep({ name: "joining", offer });
    try { const data = await ask("redeem", key); dropKey(); setKey(""); setStep({ name: "done", endsAt: data.endsAt! }); }
    catch (problem) { setError(problem instanceof Error ? problem.message : "Try again."); setStep({ name: "offer", offer }); }
  }

  if (step.name === "done") return (
    <section aria-live="polite"><h1 ref={heading} tabIndex={-1}>You’re in</h1><p>{account?.name}, your beta access runs until {date(step.endsAt)}. Your account now opens NJC+ wherever you sign in.</p><Link className="plus-button" href="/plus">Open NJC+</Link></section>
  );
  if (step.name === "offer" || step.name === "joining") {
    const { offer } = step;
    return (
      <section>
        <h1 ref={heading} tabIndex={-1}>Your invitation</h1>
        <dl className="invite__terms">
          <div><dt>Opens</dt><dd>{offer.premiumContentIncluded ? "Everything on NJC+" : offer.titles.length ? offer.titles.join(", ") : "Free NJC+ titles"}</dd></div>
          <div><dt>Includes</dt><dd>{offer.featureKeys.map((feature) => njcPlusFeatureNames[feature as NjcPlusInvitedBetaFeature] ?? feature).join(", ")}</dd></div>
          <div><dt>Lasts</dt><dd>{offer.accessDays} {offer.accessDays === 1 ? "day" : "days"} from when you join</dd></div>
          <div><dt>Account</dt><dd>{account?.email}</dd></div>
        </dl>
        <p>There’s nothing to pay. Beta access ends by itself and does not become a membership.</p>
        {error ? <p className="plus-error" role="alert">{error}</p> : null}
        <div className="dial__actions"><button type="button" className="plus-button" disabled={step.name === "joining"} onClick={() => void join(offer)}>{step.name === "joining" ? "Joining" : "Join the beta"}</button><button type="button" className="plus-button is-quiet" disabled={step.name === "joining"} onClick={() => { setStep({ name: "enter" }); setKey(""); setError(""); dropKey(); }}>Use a different key</button></div>
      </section>
    );
  }
  if (hasAccess) return <section><h1>You already have access</h1><p>{account ? `${account.email} can open NJC+ now.` : "NJC+ is open."}{key ? " The key you followed has not been used." : ""}</p><Link className="plus-button" href="/plus">Open NJC+</Link></section>;
  return (
    <section>
      <h1>NJC+ is open by invitation</h1>
      <p>Films, shows, audio and reporting from The New Jersey Courier, being tested with a small group before it opens to everyone.</p>
      {account ? (
        <form onSubmit={(event) => { event.preventDefault(); void check(key); }}>
          <label htmlFor="beta-key">Beta key</label>
          <input id="beta-key" value={key} onChange={(event) => { setKey(event.target.value); setError(""); }} placeholder="NJCP-" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60} aria-invalid={Boolean(error)} aria-describedby={error ? "beta-key-error" : "beta-key-help"} disabled={step.name === "checking"} />
          {error ? <p id="beta-key-error" className="plus-error" role="alert">{error}</p> : <p id="beta-key-help">Signed in as {account.email}. <SwitchAccount beforeLeaving={() => { if (key) holdKey(key); }} /></p>}
          <button className="plus-button" disabled={step.name === "checking"}>{step.name === "checking" ? "Checking" : "Continue"}</button>
        </form>
      ) : unverified ? (
        <><p className="plus-error" role="alert">Verify your email address before using a key. Beta access is tied to a verified address.</p><Link className="plus-button" href="/profile">Go to your account</Link></>
      ) : (
        <><p>{key ? "Your key is ready. Sign in or create an account, and you’ll come straight back here." : "Have a beta key? Sign in or create an account to use it."}</p><div className="dial__actions"><Link className="plus-button" href={signInUrl}>Sign in</Link><Link className="plus-button is-quiet" href="/sign-up?redirect_url=/plus/invite">Create an account</Link></div></>
      )}
      <p className="invite__back"><Link href="/">Back to The New Jersey Courier</Link></p>
    </section>
  );
}
