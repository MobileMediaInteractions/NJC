/**
 * The interactive films this site can open. A game is built and kept outside this repository; the site knows
 * only its name and where its build lives. Safe to import in the browser.
 */
export const interactiveIds = ["last-call-prologue"] as const;
export type InteractiveId = (typeof interactiveIds)[number];
export const interactiveNames: Record<InteractiveId, string> = { "last-call-prologue": "Twisted Ties: The Last Call, Prologue" };
export const isInteractiveId = (value: unknown): value is InteractiveId => (interactiveIds as readonly unknown[]).includes(value);
