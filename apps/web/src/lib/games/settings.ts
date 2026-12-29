import "server-only";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { gameSettings } from "@harborline/backend/schema";
import { rewardDefaults, rewardSettingsSchema } from "@/lib/games/reward-rules";

const gameSwitch = z.object({ visible: z.boolean(), hints: z.boolean() });
export const gameSettingsSchema = z.object({
  /** Shows Games to readers. Off leaves Games Studio working. */
  open: z.boolean(),
  onHomepage: z.boolean(),
  games: z.object({ overprint: gameSwitch, alibi: gameSwitch, misprint: gameSwitch }),
  /** How many past daily editions anyone can open from the archive. Shared links always work. */
  freeArchiveDays: z.number().int().min(0).max(3650),
  resultLinkDays: z.number().int().min(1).max(365),
  inventoryDays: z.number().int().min(7).max(60),
  rewards: rewardSettingsSchema,
});
export type GameSettings = z.infer<typeof gameSettingsSchema>;
export const gameSettingsDefaults: GameSettings = {
  open: true, onHomepage: true,
  games: { overprint: { visible: true, hints: true }, alibi: { visible: true, hints: true }, misprint: { visible: true, hints: true } },
  freeArchiveDays: 3650, resultLinkDays: 90, inventoryDays: 30, rewards: rewardDefaults,
};
export async function getGameSettings(): Promise<{ settings: GameSettings; revision: number }> {
  if (!hasDatabase()) return { settings: { ...gameSettingsDefaults, open: false }, revision: 0 };
  const [row] = await getDb().select().from(gameSettings).where(eq(gameSettings.id, "games")).limit(1);
  const parsed = gameSettingsSchema.safeParse({ ...gameSettingsDefaults, ...row?.config, rewards: { ...rewardDefaults, ...(row?.config.rewards as object | undefined) } });
  if (row && !parsed.success) console.error("Stored games settings are not valid; using defaults", parsed.error.issues.map((issue) => issue.path.join(".")));
  return { settings: parsed.success ? parsed.data : gameSettingsDefaults, revision: row?.revision ?? 0 };
}
