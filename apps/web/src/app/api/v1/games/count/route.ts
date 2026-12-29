import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { gameCounts } from "@harborline/backend/schema";
import { editionDay } from "@/games/calendar";
import { gameIds } from "@/games/registry";
import { limitAction, requestAddress } from "@/lib/action-rate-limit";
import { failure, sameSite } from "@/lib/games/request";
import { isLikelyBot } from "@/lib/games/bots";

const countedEvents = ["open", "first_action", "finish", "practice", "challenge_open", "challenge_start", "challenge_finish", "share_open", "share_handoff", "share_copy", "share_save", "result_page"] as const;
const input = z.object({ game: z.enum([...gameIds, "all"]), event: z.enum(countedEvents) });

/** Adds one to a daily total. The page sends this only after the reader has allowed measurement. */
export async function POST(request: Request) {
  if (!sameSite(request)) return failure("forbidden", "Not from this site.", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("invalid_request", "Unknown event.", 400);
  if (!hasDatabase() || isLikelyBot(request.headers.get("user-agent"))) return new Response(null, { status: 204 });
  if (!(await limitAction({ name: "game-count", max: 120, window: "1 m" }, requestAddress(request))).ok) return new Response(null, { status: 204 });
  await getDb().insert(gameCounts).values({ day: editionDay(), ...parsed.data, total: 1 }).onConflictDoUpdate({ target: [gameCounts.day, gameCounts.game, gameCounts.event], set: { total: sql`${gameCounts.total} + 1` } }).catch((error) => console.error("A games count was not saved", error));
  return new Response(null, { status: 204 });
}
