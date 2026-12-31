/*
 * A game can be free to everyone for a while and part of NJC+ the rest of the time. These are the only rules about
 * when, kept apart from the database so they can be tested and used in the browser.
 */
export type FreeDates = { freeFrom?: string | null; freeUntil?: string | null };
export type FreeWindow = { state: "none" | "before" | "open" | "over"; from: number | null; until: number | null };
const moment = (value: string | null | undefined) => { const at = Date.parse(value ?? ""); return Number.isFinite(at) ? at : null; };
/** Both dates are needed. A free week without an end, or one that ends before it begins, is treated as no free week. */
export function freeWindow(dates: FreeDates | null | undefined, now = Date.now()): FreeWindow {
  const from = moment(dates?.freeFrom), until = moment(dates?.freeUntil);
  if (from === null || until === null || until <= from) return { state: "none", from: null, until: null };
  return { state: now < from ? "before" : now < until ? "open" : "over", from, until };
}
/** Days, hours, minutes and seconds left. Never negative; a part of a second still counts as one. */
export function timeLeft(until: number, now: number) { const all = Math.max(0, Math.ceil((until - now) / 1000)); return { days: Math.floor(all / 86_400), hours: Math.floor(all / 3600) % 24, minutes: Math.floor(all / 60) % 60, seconds: all % 60, over: all === 0 }; }
/** What somebody may do with a game, decided in one place for the page, the buttons and the files alike. */
export type Standing = "play" | "add" | "sign-in" | "wait" | "members";
export function standing(who: { signedIn: boolean; member: boolean; owned: boolean }, window: FreeWindow): Standing {
  if (who.member) return who.owned ? "play" : "add";
  if (window.state === "open") return !who.signedIn ? "sign-in" : who.owned ? "play" : "add";
  return window.state === "before" ? "wait" : "members";
}

/** The free week: from now until noon in New Jersey, seven days on. */
export function freeWeek(now = Date.now()) {
  const zone = "America/New_York", part = (at: number) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" }).formatToParts(at).map(({ type, value }) => [type, Number(value)]));
  const today = part(now), guess = Date.UTC(today.year, today.month - 1, today.day + 7, 17), until = guess + (12 - part(guess).hour) * 36e5;
  return { freeFrom: new Date(now).toISOString(), freeUntil: new Date(until).toISOString() };
}
