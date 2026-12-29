"use client";

import { useState } from "react";
import { toLocalDateTimeInput } from "@/lib/local-datetime";

/* Plain form parts shared by the NJC+ Studio screens. */
export function Field({ label, hint, wide = false, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return <label className={`desk-field${wide ? " is-wide" : ""}`}><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}
export function Check({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className="desk-check"><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /> {label}</label>;
}
export function NumberInput({ value, step, onChange }: { value: number | null; step?: string; onChange: (value: number | null) => void }) {
  return <input type="number" min={0} step={step} value={value ?? ""} onChange={(event) => onChange(event.target.value === "" ? null : Math.max(0, Number(event.target.value)))} />;
}
export function DateInput({ id, value, onChange }: { id?: string; value?: string | null; onChange: (value: string | null) => void }) {
  return <input id={id} type="datetime-local" suppressHydrationWarning value={toLocalDateTimeInput(value)} onChange={(event) => onChange(event.target.value && !Number.isNaN(Date.parse(event.target.value)) ? new Date(event.target.value).toISOString() : null)} />;
}
export function Choice({ name, value, options, onChange }: { name: string; value: string; options: Array<{ value: string; label: string; detail?: string }>; onChange: (value: string) => void }) {
  return <>{options.map((option) => <label key={option.value}><input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} /><span><strong>{option.label}</strong>{option.detail ? <small>{option.detail}</small> : null}</span></label>)}</>;
}

export type Notice = { tone: "ok" | "error"; text: string } | null;
export function NoticeLine({ notice }: { notice: Notice }) {
  return notice ? <p className="desk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.text}</p> : null;
}

/** Sends a change to Studio and reports the outcome in words. */
export function useStudioRequest() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  async function send<T>(url: string, body: unknown, success: string, method = "POST"): Promise<T | null> {
    setBusy(true); setNotice(null);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => null) as { data?: T; error?: { message?: string } } | null;
      if (!response.ok || payload?.data === undefined) { setNotice({ tone: "error", text: payload?.error?.message ?? "That change could not be saved." }); return null; }
      setNotice({ tone: "ok", text: success });
      return payload.data;
    } catch { setNotice({ tone: "error", text: "Studio could not be reached. Nothing was changed." }); return null; }
    finally { setBusy(false); }
  }
  return { busy, notice, setNotice, send };
}
