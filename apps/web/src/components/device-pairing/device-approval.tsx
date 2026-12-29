"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PairingRequestError, formatCode, pairingCall } from "@/components/device-pairing/pairing-client";

type Target = "tv" | "androidtv" | "roku" | "web";
type Asking = { id: string; target: Target; deviceName: string; place: string | null; requestedAt: string };
type Step =
  | { name: "enter" }
  | { name: "opening" }
  | { name: "sign-in"; asking: Asking | null }
  | { name: "confirm"; asking: Asking; nonce: string }
  | { name: "finishing"; asking: Asking; nonce: string }
  | { name: "connected"; asking: Asking }
  | { name: "ended"; title: string; message: string; retry?: boolean };

const kinds: Record<Target, string> = { tv: "Apple TV", androidtv: "Android TV", roku: "Roku", web: "browser" };
const nameOf = (asking: Asking) => asking.target === "web" ? asking.deviceName : kinds[asking.target];

export type ScannedRequest = { session: string; code: string; nonce: string; target: Target };

/**
 * Approves a television or browser. The person always sees what is asking,
 * from where, and which account it would use before anything is granted.
 */
export function DeviceApproval({ kind, scanned, account, unverified, signInHref, codeSignInHref }: { kind: "tv" | "web"; scanned: ScannedRequest | null; account: { name: string; email: string } | null; unverified: boolean; signInHref: string; codeSignInHref: string }) {
  const [step, setStep] = useState<Step>(scanned ? { name: "opening" } : { name: "enter" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  const fail = useCallback((problem: unknown) => {
    const known = problem instanceof PairingRequestError ? problem : new PairingRequestError("unavailable", "That didn’t work. Try again.");
    if (known.code === "staff_sign_in_required") setStep({ name: "ended", title: "Staff accounts sign in directly", message: known.message });
    else if (["pairing_unavailable", "pairing_not_found", "pairing_conflict", "pairing_locked", "pairing_claim_mismatch"].includes(known.code)) setStep({ name: "ended", title: known.code === "pairing_conflict" ? "Already being confirmed" : "This code no longer works", message: known.message });
    else if (known.code === "unauthorized") setStep({ name: "sign-in", asking: null });
    else return known.message;
    return "";
  }, []);

  const open = useCallback(async () => {
    if (!scanned) return;
    setError(""); setStep({ name: "opening" });
    const base = `/api/v1/device-pairing/${encodeURIComponent(scanned.session)}`;
    try {
      if (!account) { setStep({ name: "sign-in", asking: await pairingCall<Asking>(`${base}/hold`, { claimNonce: scanned.nonce }) }); return; }
      setStep({ name: "confirm", nonce: scanned.nonce, asking: await pairingCall<Asking>(`${base}/claim`, { code: scanned.code, target: scanned.target, claimNonce: scanned.nonce }) });
    } catch (problem) { const message = fail(problem); if (message) setStep({ name: "ended", title: "Couldn’t open this request", message, retry: true }); }
  }, [account, fail, scanned]);

  useEffect(() => { if (!started.current) { started.current = true; queueMicrotask(() => void open()); } }, [open]);
  useEffect(() => { heading.current?.focus(); }, [step.name]);
  // Finished requests leave no usable address behind in history.
  useEffect(() => { if (["finishing", "connected", "ended"].includes(step.name) && !(step.name === "ended" && step.retry) && window.location.search) window.history.replaceState(null, "", window.location.pathname); }, [step]);

  async function find(value: string) {
    if (value.length !== 7) { setError("Enter all six characters."); return; }
    if (!account) { setStep({ name: "sign-in", asking: null }); return; }
    setBusy(true); setError("");
    try { const { claimNonce, ...asking } = await pairingCall<Asking & { claimNonce: string }>("/api/v1/device-pairing/claim", { code: value }); setCode(value); setStep({ name: "confirm", asking, nonce: claimNonce }); }
    catch (problem) { setError(fail(problem)); }
    finally { setBusy(false); }
  }

  async function approve(asking: Asking, nonce: string, value: string) {
    if (value.length !== 7) { setError("Enter all six characters."); return; }
    setBusy(true); setError("");
    try { await pairingCall(`/api/v1/device-pairing/${asking.id}/approve`, { code: value, target: asking.target, claimNonce: nonce }); setStep({ name: "finishing", asking, nonce }); }
    catch (problem) { setError(fail(problem)); }
    finally { setBusy(false); }
  }

  async function decline(asking: Asking, nonce: string) {
    setBusy(true); setError("");
    try { await pairingCall(`/api/v1/device-pairing/${asking.id}/deny`, { claimNonce: nonce }); setStep({ name: "ended", title: "Declined", message: `The ${nameOf(asking)} was not signed in, and its code no longer works.` }); }
    catch (problem) { setError(fail(problem)); }
    finally { setBusy(false); }
  }

  const finishing = step.name === "finishing" ? step : null;
  useEffect(() => {
    if (!finishing) return;
    let active = true, timer = 0;
    const until = Date.now() + 130_000;
    const look = async () => {
      const result = await pairingCall<{ status: string }>(`/api/v1/device-pairing/${finishing.asking.id}/status`, { claimNonce: finishing.nonce }).catch(() => null);
      if (!active) return;
      if (result?.status === "consumed") { setStep({ name: "connected", asking: finishing.asking }); return; }
      if (result?.status === "expired" || result?.status === "denied" || Date.now() > until) { setStep({ name: "ended", title: "It didn’t finish", message: `You approved it, but the ${nameOf(finishing.asking)} never completed. Get a new code there and try again.` }); return; }
      timer = window.setTimeout(() => void look(), 2_000);
    };
    timer = window.setTimeout(() => void look(), 1_200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [finishing]);

  const trip = (at: string, asking: Asking) => <ol className="trip" data-at={at} aria-hidden="true"><li aria-current={at === "scanned" || undefined}>This device</li><li aria-current={at === "done" || undefined}>{nameOf(asking)}</li></ol>;
  const facts = (asking: Asking) => (
    <dl className="auth__facts">
      <div><dt>Device</dt><dd>{asking.target === "web" ? asking.deviceName : asking.deviceName === kinds[asking.target] ? asking.deviceName : `${asking.deviceName}, ${kinds[asking.target]}`}</dd></div>
      <div><dt>Location</dt><dd>{asking.place ? `Near ${asking.place}` : "Not available"}</dd></div>
      <div><dt>Account</dt><dd>{account?.email ?? "You’ll sign in next"}</dd></div>
    </dl>
  );

  if (step.name === "opening") return <section aria-live="polite"><h1 ref={heading} tabIndex={-1}>Opening the request</h1></section>;
  if (step.name === "connected") return <section aria-live="polite"><h1 ref={heading} tabIndex={-1}>{step.asking.target === "web" ? "The browser is signed in" : `Your ${nameOf(step.asking)} is connected`}</h1>{trip("done", step.asking)}<p className="auth__lead">It’s using <strong>{account?.email}</strong>. You can put this away.</p><div className="auth__actions"><Link className="auth__button is-quiet" href="/profile/devices">See your devices</Link></div></section>;
  if (step.name === "finishing") return <section aria-live="polite"><h1 ref={heading} tabIndex={-1}>Approved</h1>{trip("scanned", step.asking)}<p className="auth__lead">Waiting for the {nameOf(step.asking)} to finish.</p></section>;
  if (step.name === "ended") return <section aria-live="polite"><h1 ref={heading} tabIndex={-1}>{step.title}</h1><p className="auth__lead">{step.message}</p><div className="auth__actions">{step.retry ? <button type="button" className="auth__button" onClick={() => void open()}>Try again</button> : null}{kind === "tv" ? <a className="auth__button is-quiet" href="/login/tv">Enter a different code</a> : <Link className="auth__button is-quiet" href="/profile/devices">See your devices</Link>}</div></section>;
  if (step.name === "sign-in") return (
    <section>
      <h1 ref={heading} tabIndex={-1}>{step.asking ? `Sign in to connect your ${nameOf(step.asking)}` : "Sign in to continue"}</h1>
      <p className="auth__lead">{unverified ? "Your account needs a verified email address before it can connect another device." : step.asking ? "The code will wait about five minutes while you sign in. You’ll come straight back here to approve it." : "You’ll come straight back here to enter your code."}</p>
      {step.asking ? facts(step.asking) : null}
      <div className="auth__actions"><a className="auth__button" href={unverified ? "/profile" : step.asking ? signInHref : codeSignInHref}>{unverified ? "Go to your account" : "Sign in"}</a></div>
    </section>
  );
  if (step.name === "confirm") {
    const { asking, nonce } = step;
    const browser = asking.target === "web";
    return (
      <section>
        <h1 ref={heading} tabIndex={-1}>{browser ? "Sign in this browser?" : `Connect this ${nameOf(asking)}?`}</h1>
        {trip("scanned", asking)}
        {browser
          ? <p className="auth__lead">Whoever is using it will be signed in to your whole account. Only approve a browser that’s in front of you.</p>
          : <p className="auth__lead">Check that the TV shows this exact code. It will be able to play what your account can open, but it can’t change your account.</p>}
        {browser ? null : <><p className="code-label">Code</p><span className="code">{formatCode(code || scanned?.code || "")}</span></>}
        {facts(asking)}
        <form className={browser ? "code-form" : undefined} onSubmit={(event) => { event.preventDefault(); void approve(asking, nonce, browser ? code : formatCode(code || scanned?.code || "")); }}>
          {browser ? <><label htmlFor="browser-code">Code shown in the browser</label><input id="browser-code" value={code} onChange={(event) => { setCode(formatCode(event.target.value)); setError(""); }} placeholder="ABC-234" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={7} aria-invalid={Boolean(error)} aria-describedby={error ? "approve-error" : undefined} /></> : null}
          {error ? <p id="approve-error" className="auth__error" role="alert">{error}</p> : null}
          <div className="auth__actions"><button className="auth__button" disabled={busy}>{busy ? "One moment" : browser ? "Sign in the browser" : "Yes, connect it"}</button><button type="button" className="auth__button is-quiet" disabled={busy} onClick={() => void decline(asking, nonce)}>{browser ? "Decline" : "No, that isn’t mine"}</button></div>
        </form>
      </section>
    );
  }
  if (kind === "web") return <section><h1 ref={heading} tabIndex={-1}>Scan the code again</h1><p className="auth__lead">Open the camera on this device and point it at the QR code in the browser you want to sign in.</p></section>;
  return (
    <section>
      <h1 ref={heading} tabIndex={-1}>Connect your TV</h1>
      <p className="auth__lead">Open the Courier on your Apple TV, Android TV or Roku and choose to connect an account. Then enter the code it shows.</p>
      <form className="code-form" onSubmit={(event) => { event.preventDefault(); void find(code); }}>
        <label htmlFor="tv-code">Code on your TV</label>
        <input id="tv-code" value={code} onChange={(event) => { setCode(formatCode(event.target.value)); setError(""); }} placeholder="ABC-234" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={7} aria-invalid={Boolean(error)} aria-describedby={error ? "tv-code-error" : "tv-code-help"} />
        {error ? <p id="tv-code-error" className="auth__error" role="alert">{error}</p> : <p id="tv-code-help">{account ? `Your TV will use ${account.email}.` : "You’ll be asked to sign in first."}</p>}
        <div className="auth__actions"><button className="auth__button" disabled={busy}>{busy ? "Looking" : "Continue"}</button></div>
      </form>
    </section>
  );
}
