"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** After sign-in, brings this browser's guest results into the account. The server makes sure it only counts once. */
export function ClaimPlays() {
  const router = useRouter(), [note, setNote] = useState("");
  useEffect(() => {
    // The reply is kept even if the page re-mounts, because the server reports a claim only once.
    fetch("/api/v1/games/claim", { method: "POST" }).then((response) => (response.ok ? response.json() : null)).then((json) => {
      const claimed = json?.data?.claimed ?? 0; if (!claimed) return;
      setNote(`${claimed} ${claimed === 1 ? "puzzle" : "puzzles"} from this browser added to your account.`); router.refresh();
    }).catch(() => {});
  }, [router]);
  return <p className={note ? "games-claimed" : "sr-only"} role="status">{note}</p>;
}
