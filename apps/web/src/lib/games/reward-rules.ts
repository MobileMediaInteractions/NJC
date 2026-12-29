import { z } from "zod";

/** Things that can earn. Opening a page or an autoplaying video is never one of them. */
export const rewardEvents = ["game.finished", "game.perfect", "game.all_three", "game.streak_7", "achievement"] as const;
export type RewardEvent = (typeof rewardEvents)[number];
export const rewardEventNames: Record<RewardEvent, string> = { "game.finished": "Finish a daily puzzle", "game.perfect": "Finish with the fewest moves and no hints", "game.all_three": "Finish all three on the same day", "game.streak_7": "Every seventh day of a streak", achievement: "Earn an achievement" };
const rule = z.object({ xp: z.number().int().min(0).max(1_000), picas: z.number().int().min(0).max(1_000), perDay: z.number().int().min(0).max(50), active: z.boolean() });
export const rewardSettingsSchema = z.object({
  active: z.boolean(),
  rules: z.object({ "game.finished": rule, "game.perfect": rule, "game.all_three": rule, "game.streak_7": rule, achievement: rule }),
  /** A set of days when finishing pays extra. */
  bonus: z.object({ active: z.boolean(), name: z.string().trim().min(1).max(60), percent: z.number().int().min(0).max(200), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  dailyPicas: z.number().int().min(0).max(10_000),
  /** Experience needed for level n is base × n × (n − 1) ÷ 2. */
  levelBase: z.number().int().min(10).max(10_000),
  conversion: z.object({ active: z.boolean(), picasPerCredit: z.number().int().min(1).max(1_000_000), minimumCredits: z.number().int().min(1).max(1_000), dailyCredits: z.number().int().min(0).max(1_000), monthlyCredits: z.number().int().min(0).max(10_000) }),
});
export type RewardSettings = z.infer<typeof rewardSettingsSchema>;
export const rewardDefaults: RewardSettings = {
  active: true,
  rules: { "game.finished": { xp: 20, picas: 5, perDay: 3, active: true }, "game.perfect": { xp: 10, picas: 3, perDay: 3, active: true }, "game.all_three": { xp: 25, picas: 5, perDay: 1, active: true }, "game.streak_7": { xp: 50, picas: 15, perDay: 1, active: true }, achievement: { xp: 25, picas: 0, perDay: 10, active: true } },
  bonus: { active: false, name: "Bonus weekend", percent: 100, from: "2027-01-02", to: "2027-01-03" },
  dailyPicas: 60, levelBase: 100,
  // Turning Picas into NJC+ credits has a real cost, so it stays off until someone approves a rate.
  conversion: { active: false, picasPerCredit: 500, minimumCredits: 1, dailyCredits: 1, monthlyCredits: 4 },
};
export function levelFor(xp: number, base: number) { let level = 1; while (base * level * (level + 1) / 2 <= xp) level += 1; const from = base * level * (level - 1) / 2, to = base * level * (level + 1) / 2; return { level, into: xp - from, needed: to - from }; }
/** What an event pays on a given day, before daily limits. */
export function payFor(settings: RewardSettings, event: RewardEvent, day: string) { const { xp, picas } = settings.rules[event], { bonus } = settings, more = bonus.active && day >= bonus.from && day <= bonus.to ? 1 + bonus.percent / 100 : 1; return { xp: Math.round(xp * more), picas: Math.round(picas * more) }; }
