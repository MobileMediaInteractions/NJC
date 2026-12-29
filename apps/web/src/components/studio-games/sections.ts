export const studioSections = [
  { id: "today", name: "Today", about: "What players see right now" },
  { id: "games", name: "Games", about: "Which games are open, and their hints" },
  { id: "create", name: "Create", about: "Make a puzzle by hand, or start from a generated one" },
  { id: "calendar", name: "Calendar", about: "Every scheduled puzzle and its health" },
  { id: "players", name: "Players", about: "Balances, purchases and refunds" },
  { id: "challenges", name: "Challenges", about: "Invitations between friends and result pages" },
  { id: "achievements", name: "Achievements", about: "Badges, and how many people hold each" },
  { id: "rewards", name: "Rewards", about: "What Picas can buy" },
  { id: "economy", name: "Economy", about: "What earns, how much, and a simulator" },
  { id: "analytics", name: "Analytics", about: "Starts, finishes and next-day returns" },
  { id: "art", name: "Art & Sharing", about: "Covers, share pictures and link previews" },
  { id: "settings", name: "Settings", about: "Whether games are open, and what stays available" },
] as const;
export type StudioSection = (typeof studioSections)[number]["id"];
export const isStudioSection = (value: string): value is StudioSection => studioSections.some((section) => section.id === value);
