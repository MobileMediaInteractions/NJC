import "server-only";

import { notFound } from "next/navigation";
import { nextEditionAt } from "@/games/calendar";
import { gameIds, isGameId, type GameId } from "@/games/registry";
import { getGameSettings } from "@/lib/games/settings";

/** Pages for a hidden game do not exist, for readers or for link previews. */
export async function openGame(value: string): Promise<{ game: GameId; hints: boolean; others: GameId[] }> {
  if (!isGameId(value)) notFound();
  const { settings } = await getGameSettings();
  if (!settings.open || !settings.games[value].visible) notFound();
  return { game: value, hints: settings.games[value].hints, others: gameIds.filter((id) => id !== value && settings.games[id].visible) };
}
export const nextAt = () => nextEditionAt().toISOString();
