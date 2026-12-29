/** Sets of three inks for Overprint. A set changes how plates look, never how they behave. */
export const inkSets = {
  press: { name: "Press", inks: ["#E8432E", "#1F6FD6", "#F2B705"], names: ["Coral", "Blue", "Yellow"] },
  diner: { name: "Diner", inks: ["#D8327A", "#12A5A0", "#F59B23"], names: ["Pink", "Teal", "Orange"] },
  shore: { name: "Shore", inks: ["#EE6C4D", "#3C6E91", "#8CC084"], names: ["Shell", "Slate", "Grass"] },
  boardwalk: { name: "Boardwalk", inks: ["#7B4BB7", "#E8542F", "#5AAE3A"], names: ["Violet", "Red", "Green"] },
} as const;
export type InkSetId = keyof typeof inkSets;
export const inkSet = (id: unknown): InkSetId => (typeof id === "string" && Object.hasOwn(inkSets, id) ? (id as InkSetId) : "press");
