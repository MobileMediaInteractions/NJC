/** What every part of the site knows about each game. Safe in the browser. */
export const gameIds = ["overprint", "alibi", "misprint"] as const;
export type GameId = (typeof gameIds)[number];
export const difficulties = ["gentle", "steady", "tricky"] as const;
export type GameDifficulty = (typeof difficulties)[number];
export const difficultyNames: Record<GameDifficulty, string> = { gentle: "Gentle", steady: "Steady", tricky: "Tricky" };

export type GameInfo = {
  id: GameId; name: string; goal: string; invite: string; minutes: string;
  /** Used by art, share images and boards alike. Ink on paper keeps at least 4.5 to 1. */
  colors: { ground: string; ink: string; first: string; second: string; third: string };
};
export const games: Record<GameId, GameInfo> = {
  overprint: {
    id: "overprint", name: "Overprint", minutes: "2 to 5 minutes",
    goal: "Slide and turn three plates so two inks meet on every marked square, and nowhere else.",
    invite: "Three plates, one print. Can you get two inks on every mark?",
    colors: { ground: "#F3EFE2", ink: "#1B1B3A", first: "#E8432E", second: "#1F6FD6", third: "#F2B705" },
  },
  alibi: {
    id: "alibi", name: "Alibi", minutes: "5 to 15 minutes",
    goal: "Find the one statement that can’t be true, and the exhibits that prove it.",
    invite: "One of these stories can’t be true. Can you prove which?",
    colors: { ground: "#D9E4DC", ink: "#14302B", first: "#C8452F", second: "#2F6F63", third: "#E9C46A" },
  },
  misprint: {
    id: "misprint", name: "Misprint", minutes: "1 to 4 minutes",
    goal: "Swap letters up and down the columns until every line fits its clue.",
    invite: "Every swap changes two words. Can you set all four lines?",
    colors: { ground: "#F6D9D0", ink: "#3A1420", first: "#8C1C3B", second: "#D96C4A", third: "#F6F1E7" },
  },
};
export const isGameId = (value: unknown): value is GameId => typeof value === "string" && (gameIds as readonly string[]).includes(value);

export const gamePath = (game: GameId) => `/games/${game}`;
/** The lasting address of one puzzle. It never means "today". */
export const editionPath = (game: GameId, edition: number | string) => `/games/${game}/${edition}`;
