import "server-only";

import { games, editionPath, type GameId } from "@/games/registry";
import { editionLabel } from "@/games/share-text";
import { detail, outcome, sentence } from "@/games/score";
import { CARD_VERSION } from "@/lib/games/cards";
import type { EditionRow } from "@/lib/games/editions";
import type { ResultSnapshot } from "@/lib/games/plays";
import { socialMetadata } from "@/lib/social/metadata";

const wide = { width: 1200, height: 630 };
export function editionMetadata(row: EditionRow) {
  const game = row.game as GameId, key = row.slug ?? String(row.number), label = editionLabel({ game, number: row.number, title: row.title });
  return socialMetadata({ title: label, exactTitle: true, description: `${games[game].invite} Play free in your browser, with no sign-in.`, path: editionPath(game, key), siteName: "Courier Games", picture: { ...wide, url: `/social/games/${CARD_VERSION}/wide/${game}/${key}`, alt: `Cover art for ${label}, a puzzle from Courier Games.` } });
}
export function resultMetadata(token: string, { game, score }: ResultSnapshot, row: EditionRow) {
  const label = editionLabel({ game, number: row.number, title: row.title }), said = `${sentence(outcome(score))}, ${detail(score)}`;
  return socialMetadata({ title: `${label}: ${outcome(score).toLowerCase()}`, exactTitle: true, description: `${said}. Can you do better on the same puzzle?`, path: `/games/r/${token}`, index: false, siteName: "Courier Games", picture: { ...wide, url: `/social/games/${CARD_VERSION}/wide/r/${token}`, alt: `Result for ${label}. ${said}.` } });
}
export const gamesHubMetadata = (path = "/games", title = "Courier Games", description = "Three original puzzles a day: overlap the inks, break the alibi, fix the misprint. Free, with no sign-in.") =>
  socialMetadata({ title, exactTitle: true, description, path, siteName: "Courier Games", picture: { ...wide, url: `/social/games/${CARD_VERSION}/wide/hub`, alt: "Cover art for the three Courier Games: overlapping printed shapes, a witness with a tram ticket over the eyes, and rows of type." } });
