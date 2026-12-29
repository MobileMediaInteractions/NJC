import { hasAnalyticsConsent } from "@/lib/analytics-consent";
import type { GameId } from "@/games/registry";

export type GameEvent = "open" | "first_action" | "finish" | "practice" | "challenge_open" | "challenge_start" | "challenge_finish" | "share_open" | "share_handoff" | "share_copy" | "share_save" | "result_page";
/** Adds one to a daily total, and only after the reader has said yes to measurement. */
export function count(game: GameId | "all", event: GameEvent) {
  try { if (!hasAnalyticsConsent(window.localStorage)) return; } catch { return; }
  void fetch("/api/v1/games/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game, event }), keepalive: true }).catch(() => {});
}
