"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PairingRequestError, pairingCall } from "@/components/device-pairing/pairing-client";

type Device = { id: string; deviceName: string; platform: string; place: string | null; createdAt: string; lastSeenAt: string; expiresAt: string };
type Browser = { id: string; name: string; place: string; lastSeenAt: Date; current: boolean; signOut: () => Promise<unknown> };

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/New_York" });
const platforms: Record<string, string> = { tvos: "Apple TV", androidtv: "Android TV", roku: "Roku" };

/** Televisions come from the Courier; browsers and phones come from the account provider. */
export function DeviceList({ initial }: { initial: Device[] | null }) {
  const { user } = useUser();
  const { sessionId } = useAuth();
  const [devices, setDevices] = useState(initial);
  const [browsers, setBrowsers] = useState<Browser[] | null | "failed">(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      const sessions = await user.getSessions();
      return sessions.filter((session) => session.status === "active").map((session): Browser => {
        const activity = session.latestActivity;
        return {
          id: session.id, current: session.id === sessionId, lastSeenAt: session.lastActiveAt, signOut: () => session.revoke(),
          name: [activity?.browserName, activity?.deviceType].filter(Boolean).join(" on ") || (activity?.isMobile ? "A phone or tablet" : "A browser"),
          place: [activity?.city, activity?.country].filter(Boolean).join(", "),
        };
      });
    };
    load().then((rows) => { if (active) setBrowsers(rows); }).catch(() => { if (active) setBrowsers("failed"); });
    return () => { active = false; };
  }, [sessionId, user]);

  async function act(id: string, work: () => Promise<unknown>, done: string) {
    setBusy(id); setNotice(null);
    try { await work(); setNotice({ error: false, text: done }); }
    catch (error) { setNotice({ error: true, text: error instanceof PairingRequestError ? error.message : "That didn’t work. Try again." }); }
    finally { setBusy(""); }
  }
  const others = Array.isArray(browsers) ? browsers.filter((browser) => !browser.current) : [];

  return (
    <>
      <p role="status" className={notice?.error ? "device-list__error" : "device-list__notice"}>{notice?.text}</p>
      <section className="device-list">
        <header><h2>TVs</h2><Link href="/login/tv">Connect a TV</Link></header>
        {devices === null ? <p>Your TVs can’t be listed right now. Try again shortly.</p> : devices.length === 0 ? <p>No TV is signed in.</p> : (
          <ul>{devices.map((device) => (
            <li key={device.id}>
              <div><h3>{device.deviceName}</h3><p>{device.deviceName !== platforms[device.platform] ? `${platforms[device.platform] ?? "TV"}. ` : ""}Connected {day.format(new Date(device.createdAt))}{device.place ? ` near ${device.place}` : ""}, last used {day.format(new Date(device.lastSeenAt))}. Stays connected until {day.format(new Date(device.expiresAt))}.</p></div>
              <button type="button" disabled={Boolean(busy)} aria-label={`Sign out ${device.deviceName}, connected ${day.format(new Date(device.createdAt))}`} onClick={() => void act(device.id, async () => { await pairingCall("/api/v1/account/devices", { id: device.id }, "DELETE"); setDevices((rows) => rows?.filter((row) => row.id !== device.id) ?? null); }, `${device.deviceName} is signed out.`)}>{busy === device.id ? "Signing out" : "Sign out"}</button>
            </li>
          ))}</ul>
        )}
      </section>
      <section className="device-list">
        <header><h2>Browsers and phones</h2></header>
        {browsers === null ? <p>Looking them up.</p> : browsers === "failed" ? <p>These can’t be listed right now. Try again shortly.</p> : (
          <ul>{browsers.map((browser) => (
            <li key={browser.id}>
              <div><h3>{browser.name}</h3><p>{browser.current ? "This is the one you’re using." : `Last used ${day.format(browser.lastSeenAt)}${browser.place ? ` near ${browser.place}` : ""}.`}</p></div>
              {browser.current ? null : <button type="button" disabled={Boolean(busy)} aria-label={`Sign out ${browser.name}, last used ${day.format(browser.lastSeenAt)}`} onClick={() => void act(browser.id, async () => { await browser.signOut(); setBrowsers((rows) => Array.isArray(rows) ? rows.filter((row) => row.id !== browser.id) : rows); }, `${browser.name} is signed out.`)}>{busy === browser.id ? "Signing out" : "Sign out"}</button>}
            </li>
          ))}</ul>
        )}
      </section>
      {(devices?.length ?? 0) + others.length > 1 ? (
        <section className="device-list">
          <header><h2>Sign out everywhere else</h2></header>
          {asking ? <p>This signs out every TV, phone and browser except this one. <button type="button" disabled={Boolean(busy)} onClick={() => void act("all", async () => { await pairingCall("/api/v1/account/devices", { all: true }, "DELETE"); setDevices((rows) => rows && []); await Promise.all(others.map((browser) => browser.signOut())); setBrowsers((rows) => Array.isArray(rows) ? rows.filter((row) => row.current) : rows); setAsking(false); }, "Everything else is signed out.")}>{busy === "all" ? "Signing out" : "Sign them all out"}</button> <button type="button" onClick={() => setAsking(false)}>Keep them</button></p>
            : <p><button type="button" onClick={() => setAsking(true)}>Sign out {(devices?.length ?? 0) + others.length} others</button></p>}
        </section>
      ) : null}
    </>
  );
}
