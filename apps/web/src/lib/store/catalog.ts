import type { InteractiveId } from "@/lib/interactive/registry";
/** What the store says about each game. Nothing here may give the story away. */
export type StoreGame = {
  name: string; part: string; title: [string, string]; line: string; about: string[]; doing: { what: string; how: string }[]; before: string[]; /** Which version is being given out, and what that means, for a game that isn't finished. */ version?: { name: string; about: string }; facts: { name: string; value: string }[];
  /** A film of the game. It never starts by itself, and nothing of it is fetched until somebody asks. */
  trailer?: { src: string; poster: string; seconds: number; about: string };
  art: { wide: string; tall: string; alt: string }; stills: { src: string; alt: string; width: number; height: number }[];
};
const at = (name: string) => `/store/last-call-prologue/${name}.webp`;
export const storeGames: Record<InteractiveId, StoreGame> = {
  "last-call-prologue": {
    name: "Twisted Ties: The Last Call", part: "Episode 0, Prologue", title: ["TWISTED TIES", "THE LAST CALL"],
    line: "One ordinary afternoon, from the school bus to a phone call.",
    about: ["You ride the bus home. You let yourself in, find something to eat, and look around a house that says a lot about the people who live in it.", "This is the first part of Twisted Ties: The Last Call, a story you walk through at your own pace. It comes before the film, and you don’t need to know anything about either to begin."],
    doing: [
      { what: "Look closely", how: "Notes, photographs and small things around the house. What you notice is remembered." },
      { what: "Choose what to say", how: "Texts and calls are yours to answer. You can take as long as you like." },
      { what: "Pick her look", how: "Several outfits, and a wardrobe if you change your mind." },
      { what: "Stop anywhere", how: "Your place is kept in your account, on any device." },
    ],
    before: ["This story is about a teenager who dies by suicide. It is never shown, and you are never asked to take part in it. You can skip that part, or stop at any time, without losing anything.", "If you need to talk to someone: in the United States, call or text 988 at any hour. Elsewhere, findahelpline.com lists people near you."],
    version: { name: "Alpha 0.1.0", about: "This is an early version. The whole story can be played, but it isn’t the finished game: some movement, pictures and sounds will change, and parts of the house are still being added. You may run into faults." },
    facts: [
      { name: "Length", value: "About 20 minutes, longer if you explore" }, { name: "Plays in", value: "Your browser. Nothing to install" },
      { name: "Works best on", value: "A computer with headphones" }, { name: "Controls", value: "Keyboard, mouse, touch or gamepad" },
      { name: "Accessibility", value: "Captions, larger text, less camera movement, no time limits, changeable keys" }, { name: "Created by", value: "Alan Michaelsen" },
    ],
    trailer: { src: "/store/last-call-prologue/trailer.mp4", poster: at("trailer"), seconds: 87, about: "The trailer has music and written words, and nobody speaks. A school bus crosses a misty town. A teenager walks home up an alley, lets herself in and calls out to an empty house. We look closely at a photograph, a phone, a wardrobe, a sketchbook and a piano. Drawn figures cross the lens of her glasses. In the evening one window is lit, and a phone lies beside her. The title is written in telephone wire." },
    art: { wide: at("room"), tall: at("room-tall"), alt: "A teenager in glasses and a blue sweater sits on the edge of a bed in a lilac room, looking toward the window." },
    stills: [
      { src: at("street"), alt: "A school bus coming down a misty street of row houses.", width: 1920, height: 798 },
      { src: at("aisle"), alt: "The inside of the bus from the back seats, as somebody walks to the front.", width: 1920, height: 798 },
      { src: at("house"), alt: "The back of a pale house behind a fence, late in the afternoon.", width: 1920, height: 798 },
    ],
  },
};
