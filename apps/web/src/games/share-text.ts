import { games, type GameId } from "./registry";
import { outcome, sentence, textMark, type GameScore } from "./score";

export type EditionName = { game: GameId; number: number | null; title: string | null };
export const editionLabel = ({ game, number, title }: EditionName) => (number ? `${games[game].name} #${number}` : `${games[game].name}: ${title}`);
/** An invitation. It says nothing about how the sender did. */
export const challengeText = (edition: EditionName) => `${editionLabel(edition)}. ${games[edition.game].invite}`;
/** A result in one or two short lines, with nothing that helps solve the puzzle. */
export function resultText(edition: EditionName, score: GameScore): string {
  const facts = [outcome(score)];
  if (score.solved && score.game !== "alibi") { const over = score.moves - score.par; facts.push(over <= 0 ? "perfect" : `${over} over par`); }
  if (score.game === "alibi") facts.push(`${score.examined} ${score.examined === 1 ? "exhibit" : "exhibits"} examined`);
  facts.push(score.hints ? `${score.hints} ${score.hints === 1 ? "hint" : "hints"}` : "no hints");
  return `${editionLabel(edition)}: ${sentence(facts.join(", ").replace(/^./, (first) => first.toLowerCase()))}\n${textMark(score)}`;
}
