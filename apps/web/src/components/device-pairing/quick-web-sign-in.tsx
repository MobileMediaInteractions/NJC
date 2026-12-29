"use client";

import { useSignIn } from "@clerk/nextjs";
import type { PairingPollResult, PairingRequest } from "@harborline/contracts";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { PairingRequestError, pairingCall } from "@/components/device-pairing/pairing-client";

type Step =
  | { name: "starting" }
  | { name: "waiting" | "scanned"; request: PairingRequest }
  | { name: "stopped"; title: string; message: string }
  | { name: "done"; account: string };

/** Codes shown before the page rests, so a forgotten tab stops asking for new ones. */
const codesBeforeRest = 5;

export function QuickWebSignIn({ returnTo, returnName, signInHref }: { returnTo: string; returnName: string; signInHref: string }) {
  const { signIn } = useSignIn();
  const [step, setStep] = useState<Step>({ name: "starting" });
  const [seconds, setSeconds] = useState(60);
  const [offline, setOffline] = useState(false);
  const shown = useRef(0);
  const started = useRef(false);
  const exchanging = useRef(false);
  const signInRef = useRef(signIn);
  useEffect(() => { signInRef.current = signIn; }, [signIn]);

  const begin = useCallback(async (fresh = false) => {
    if (fresh) shown.current = 0;
    if (shown.current >= codesBeforeRest) { setStep({ name: "stopped", title: "Still there?", message: "This page stopped making new codes because none were scanned." }); return; }
    shown.current += 1;
    exchanging.current = false;
    setStep((current) => current.name === "waiting" ? current : { name: "starting" });
    try {
      const request = await pairingCall<PairingRequest>("/api/v1/device-pairing", { target: "web", deviceName: "Web browser" });
      setSeconds(request.lifetimeSeconds); setOffline(false); setStep({ name: "waiting", request });
    } catch (error) { setStep({ name: "stopped", title: "No code right now", message: error instanceof Error ? error.message : "Try again." }); }
  }, []);

  useEffect(() => { if (!started.current) { started.current = true; queueMicrotask(() => void begin(true)); } }, [begin]);

  const request = step.name === "waiting" || step.name === "scanned" ? step.request : null;
  const waiting = step.name === "waiting";

  useEffect(() => {
    if (!request || !waiting) return;
    const ends = Date.now() + (Date.parse(request.expiresAt) - Date.now());
    const timer = window.setInterval(() => { const left = Math.max(0, Math.ceil((ends - Date.now()) / 1_000)); setSeconds(left); if (!left) { window.clearInterval(timer); void begin(); } }, 1_000);
    return () => window.clearInterval(timer);
  }, [begin, request, waiting]);

  const id = request?.id, secret = request?.deviceSecret;
  useEffect(() => {
    if (!id || !secret) return;
    let active = true, misses = 0, timer = 0;
    const poll = async () => {
      try {
        const result = await pairingCall<PairingPollResult & { account?: { name: string } }>(`/api/v1/device-pairing/${id}/poll`, { deviceSecret: secret });
        if (!active) return;
        misses = 0; setOffline(false);
        if (result.status === "processing") setStep((current) => current.name === "waiting" ? { name: "scanned", request: current.request } : current);
        else if (result.status === "approved" && "ticket" in result) {
          if (exchanging.current) return;
          exchanging.current = true;
          const attempt = await signInRef.current.ticket({ ticket: result.ticket });
          if (attempt.error) throw new PairingRequestError("exchange", "The approval went through, but this browser couldn’t finish. Get a new code to try again.");
          if (signInRef.current.status && signInRef.current.status !== "complete") throw new PairingRequestError("exchange", "This account needs another step to sign in. Use your email address instead.");
          const finished = await signInRef.current.finalize();
          if (finished?.error) throw new PairingRequestError("exchange", "The approval went through, but this browser couldn’t finish. Get a new code to try again.");
          if (active) setStep({ name: "done", account: result.account?.name ?? "" });
          return;
        } else if (result.status === "denied") { setStep({ name: "stopped", title: "Sign-in declined", message: "The request was declined on the phone. Nobody was signed in here." }); return; }
        else if (result.status === "consumed") { setStep({ name: "stopped", title: "That code was already used", message: "Each code works once. Get a new one to sign in here." }); return; }
        else if (result.status === "expired") { setStep({ name: "stopped", title: "That took too long", message: "The request ended before it was approved. Nobody was signed in here." }); return; }
      } catch (error) {
        if (!active) return;
        const known = error instanceof PairingRequestError ? error : null;
        if (known?.code === "exchange" || known?.code === "pairing_not_found") { setStep({ name: "stopped", title: "Sign-in didn’t finish", message: known.message }); return; }
        misses += 1;
        if (misses > 1) setOffline(true);
      }
      if (active) timer = window.setTimeout(() => void poll(), misses ? Math.min(10_000, 2_000 * misses) : 2_000);
    };
    timer = window.setTimeout(() => void poll(), 1_500);
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, secret]);

  useEffect(() => {
    if (step.name !== "done") return;
    const timer = window.setTimeout(() => window.location.assign(returnTo), 1_800);
    return () => window.clearTimeout(timer);
  }, [returnTo, step.name]);

  const at = step.name === "scanned" ? "scanned" : step.name === "done" ? "done" : step.name === "stopped" ? "stopped" : "waiting";
  const trip = <ol className="trip" data-at={at} aria-hidden="true"><li aria-current={at !== "scanned" || undefined}>This browser</li><li aria-current={at === "scanned" || undefined}>Your phone</li></ol>;

  if (step.name === "done") return <section aria-live="polite"><h1>You’re signed in{step.account ? ` as ${step.account}` : ""}</h1>{trip}<p className="auth__lead">Taking you to {returnName}.</p><div className="auth__actions"><a className="auth__button" href={returnTo}>Continue</a></div></section>;
  if (step.name === "stopped") return <section aria-live="polite"><h1>{step.title}</h1>{trip}<p className="auth__lead">{step.message}</p><div className="auth__actions"><button type="button" className="auth__button" onClick={() => void begin(true)}>Get a new code</button><a className="auth__button is-quiet" href={signInHref}>Use your email instead</a></div></section>;
  return (
    <section>
      <h1>{step.name === "scanned" ? "Finish on your phone" : "Sign in with your phone"}</h1>
      {trip}
      <div className="pair">
        <div className="pair__qr" data-spent={step.name === "scanned" || undefined}>{request ? <Image src={request.qrImageUrl} alt={step.name === "scanned" ? "" : "QR code. Scan it with your phone’s camera to sign in to this browser."} width={260} height={260} unoptimized priority /> : null}{step.name === "scanned" ? <span>Scanned</span> : null}</div>
        <div>
          {step.name === "scanned"
            ? <p>Enter this code on your phone, then approve. If you didn’t scan it yourself, cancel.</p>
            : <ol><li>Point your phone’s camera at the code, or scan it in the Courier app.</li><li>Check that your phone names this browser.</li><li>Enter the code below on your phone and approve.</li></ol>}
          <p className="code-label" id="browser-code">Your code</p>
          <span className="code" aria-labelledby="browser-code">{request?.userCode ?? "\u00a0"}</span>
          <p className="pair__status" role="status">{offline ? "Connection lost. Still trying." : step.name === "scanned" ? "Waiting for your approval." : request ? "" : "Getting a code."}{waiting && !offline ? <span aria-hidden="true">New code in {seconds} seconds.</span> : null}</p>
        </div>
      </div>
      <div className="auth__actions">
        {step.name === "scanned" ? <button type="button" className="auth__button is-quiet" onClick={() => { void pairingCall(`/api/v1/device-pairing/${request!.id}/cancel`, { deviceSecret: request!.deviceSecret }).catch(() => undefined); setStep({ name: "stopped", title: "Sign-in cancelled", message: "That code no longer works, and nobody was signed in here." }); }}>Cancel</button> : <a className="auth__link" href={signInHref}>Use your email instead</a>}
      </div>
    </section>
  );
}
