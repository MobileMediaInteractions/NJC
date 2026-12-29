"use client";

import { useState, useTransition } from "react";

/** Saves a title to My List. Shows the new state at once and puts it back if saving fails. */
export function ListButton({ contentId, title, saved: initial, enabled }: { contentId: string; title: string; saved: boolean; enabled: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (!enabled) return null;
  function toggle() {
    const next = !saved;
    setSaved(next); setError("");
    start(async () => {
      const response = await fetch("/api/v1/plus/list", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentId, saved: next }) }).catch(() => null);
      if (!response?.ok) { setSaved(!next); setError(response?.status === 401 ? "Sign in to keep a list." : "Your list was not changed. Try again."); }
    });
  }
  return (
    <>
      <button type="button" className="plus-button is-quiet" aria-pressed={saved} disabled={pending} onClick={toggle}>{saved ? "On My List" : "Add to My List"}<span className="sr-only">: {title}</span></button>
      {error ? <span role="alert" className="plus-error">{error}</span> : null}
    </>
  );
}
