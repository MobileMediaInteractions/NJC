"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { courierCutDistributionModes, resolveCourierCutDistributionMode, withCourierCutDistributionMode } from "@/lib/courier-cut-contract";
import type { FeatureFlagState } from "@/lib/feature-flags";

const names: Record<string, [string, string]> = {
  njc_plus_video: ["Films and shows", "Video titles, the player and viewing progress"],
  njc_plus_audio: ["Audio", "Audio stories and listening progress"],
  njc_plus_podcasts: ["Podcasts", "Podcast series and episodes"],
  njc_plus_live: ["Live", "Live video, audio and breaking coverage"],
  njc_plus_search: ["Search", "Finding titles by name, subject or person"],
  njc_plus_comments: ["Comments", "Conversation under titles that allow it"],
  njc_plus_membership_branding: ["Member recognition", "NJC+ marking across the site for members"],
  njc_plus_preview_club: ["The Courier Cut", "Private early screenings for invited people"],
  njc_plus_paywalls: ["Membership rules", "Checks who may open each title and shows what membership includes"],
  njc_plus_trials: ["Trials", "Trial offers and who can take them"],
  njc_plus_access_credits: ["Access credits", "Credit balances and redeeming them"],
  njc_plus_checkout: ["Checkout", "Taking payments and starting subscriptions"],
};
const selling = ["njc_plus_paywalls", "njc_plus_trials", "njc_plus_access_credits", "njc_plus_checkout"];

export function NjcPlusFlags({ initial, canManage }: { initial: FeatureFlagState[]; canManage: boolean }) {
  const [flags, setFlags] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const parent = flags[0]!;
  const wasOpen = saved[0]!.enabled;
  const dirty = flags.some((flag, index) => flag.enabled !== saved[index]!.enabled || JSON.stringify(flag.configuration) !== JSON.stringify(saved[index]!.configuration));
  const set = (key: string, change: Partial<FeatureFlagState>) => { setFlags((current) => current.map((flag) => flag.key === key ? { ...flag, ...change } : flag)); setMessage(null); setConfirming(false); };

  async function save() {
    setBusy(true); setMessage(null);
    try {
      const response = await fetch("/api/v1/studio/njc-plus/flags", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ flags: flags.map(({ key, enabled, configuration }) => ({ key, enabled, configuration })) }) });
      const payload = await response.json() as { data?: FeatureFlagState[]; error?: { message?: string } };
      if (response.ok && payload.data) { setFlags(payload.data); setSaved(payload.data); setMessage({ tone: "ok", text: "Saved." }); }
      else setMessage({ tone: "error", text: payload.error?.message ?? "These controls could not be saved." });
    } catch { setMessage({ tone: "error", text: "Studio could not be reached. Nothing was changed." }); }
    setBusy(false); setConfirming(false);
  }
  const row = (flag: FeatureFlagState) => <label key={flag.key} className="composer__check"><input type="checkbox" checked={flag.enabled} onChange={(event) => set(flag.key, { enabled: event.target.checked })} /><span><strong>{names[flag.key]?.[0] ?? flag.key}</strong><small>{names[flag.key]?.[1] ?? flag.description}</small></span></label>;
  const cut = flags.find((flag) => flag.key === "njc_plus_preview_club");

  return (
    <fieldset className="composer release-controls" disabled={!canManage || busy}>
      <legend className="sr-only">Release controls</legend>
      {!canManage ? <p className="desk-notice">Only an administrator can change these.</p> : null}
      <section className="desk-section">
        <header><h2>Who can enter NJC+</h2></header>
        <div className="composer__choices">
          <label><input type="radio" name="release" checked={!parent.enabled} onChange={() => set(parent.key, { enabled: false })} /><span><strong>Invited people only</strong><small>Beta testers and people with access you have given. Everyone else reaches the invitation page.</small></span></label>
          <label><input type="radio" name="release" checked={parent.enabled} onChange={() => set(parent.key, { enabled: true })} /><span><strong>Everyone</strong><small>NJC+ becomes public, with the features chosen below.</small></span></label>
        </div>
      </section>
      <section className="desk-section">
        <header><h2>What the public would see</h2></header>
        <p className="composer__hint">These apply once NJC+ is open to everyone. Beta testers get the features chosen on their invitation.</p>
        {flags.slice(1).filter((flag) => !selling.includes(flag.key)).map(row)}
      </section>
      <section className="desk-section">
        <header><h2>Membership and payment</h2></header>
        {flags.slice(1).filter((flag) => selling.includes(flag.key)).map(row)}
      </section>
      {cut ? (
        <section className="desk-section">
          <header><h2>Where Courier Cut screenings play</h2></header>
          <div className="composer__choices">{courierCutDistributionModes.map((mode) => <label key={mode}><input type="radio" name="courier-cut" checked={resolveCourierCutDistributionMode(cut.configuration) === mode} onChange={() => set(cut.key, { configuration: withCourierCutDistributionMode(cut.configuration, mode) })} /><span><strong>{mode === "njc_plus_only" ? "In NJC+ only" : "In NJC+ and on The Courier Cut site"}</strong><small>{mode === "njc_plus_only" ? "The Courier Cut site shows the invitation and sends people to NJC+." : "One invitation opens the screening in either place."}</small></span></label>)}</div>
        </section>
      ) : null}
      <div className="release-controls__save">
        {confirming ? (
          <div className="desk-notice" role="alertdialog" aria-label="Open NJC+ to everyone">
            <p><strong>This opens NJC+ to everyone straight away.</strong> Anyone will be able to visit it, and search engines may list it.</p>
            <div className="desk-actions"><Button onClick={() => void save()}>Open NJC+ to everyone</Button><Button variant="outline" onClick={() => setConfirming(false)}>Keep it invited only</Button></div>
          </div>
        ) : <Button disabled={!dirty} onClick={() => parent.enabled && !wasOpen ? setConfirming(true) : void save()}>{busy ? "Saving" : "Save controls"}</Button>}
        {message ? <p role={message.tone === "error" ? "alert" : "status"}>{message.text}</p> : null}
      </div>
    </fieldset>
  );
}
