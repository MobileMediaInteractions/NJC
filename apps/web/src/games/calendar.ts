/* Editions change at midnight in New Jersey, whatever the server or the player's clock says. */
export const GAMES_TIMEZONE = "America/New_York";
/** Edition 1 of every game. Never change this after launch: numbers are counted from it. */
export const FIRST_EDITION_DATE = "2026-12-29";
const format = new Intl.DateTimeFormat("en-CA", { timeZone: GAMES_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export const editionDay = (now = new Date()) => format.format(now);
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
export const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && addDays(day, 0) === day;
export const addDays = (day: string, count: number) => new Date((dayNumber(day) + count) * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);
export const numberForDay = (day: string) => daysBetween(FIRST_EDITION_DATE, day) + 1;
export const dayForNumber = (number: number) => addDays(FIRST_EDITION_DATE, number - 1);
/** Monday starts easy and the weekend gets harder. */
export function difficultyForDay(day: string) { const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); return ([1, 2].includes(weekday) ? "gentle" : [0, 6].includes(weekday) ? "tricky" : "steady") as "gentle" | "steady" | "tricky"; }
export const longDay = (day: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
/** The instant the next edition opens. Daylight saving days are 23 or 25 hours long, so this searches rather than adds. */
export function nextEditionAt(now = new Date()): Date {
  const today = editionDay(now); let low = now.getTime(), high = low + 26 * 3_600_000;
  while (high - low > 500) { const middle = Math.floor((low + high) / 2); if (editionDay(new Date(middle)) === today) low = middle; else high = middle; }
  return new Date(Math.floor(high / 1_000) * 1_000);
}
