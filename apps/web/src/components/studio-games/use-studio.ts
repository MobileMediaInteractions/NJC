"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type Said = { text: string; bad: boolean; details?: string[] } | null;
/** Sends one change, then reloads the page's data. The message always says what actually happened. */
export function useStudio() {
  const router = useRouter(), [busy, setBusy] = useState(false), [said, setSaid] = useState<Said>(null);
  async function send(body: Record<string, unknown>, done: string): Promise<Record<string, unknown> | null> {
    setBusy(true); setSaid(null);
    try {
      const response = await fetch("/api/v1/studio/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), json = await response.json();
      if (!response.ok) { setSaid({ text: json.error?.message ?? "Nothing was changed.", bad: true, details: json.error?.details }); return null; }
      setSaid({ text: done, bad: false }); router.refresh(); return json.data ?? {};
    } catch { setSaid({ text: "The connection dropped, so this may not have saved. Reload to check.", bad: true }); return null; } finally { setBusy(false); }
  }
  return { busy, said, setSaid, send };
}
