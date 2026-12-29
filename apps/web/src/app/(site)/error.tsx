"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("A public page failed to render", error); }, [error]);
  return (
    <div className="lost lost--inside" role="alert">
      <h1>This page didn’t load</h1>
      <p>Something went wrong on our side. Trying again often fixes it.</p>
      <p><button type="button" onClick={reset}>Try again</button> <Link href="/">Front page</Link></p>
    </div>
  );
}
