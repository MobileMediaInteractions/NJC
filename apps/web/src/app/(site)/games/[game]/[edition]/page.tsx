import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditionPage } from "@/components/games/edition-page";
import { WithdrawnPage } from "@/components/games/withdrawn";
import { findEdition } from "@/lib/games/editions";
import { openGame } from "@/lib/games/pages";
import { editionMetadata } from "@/lib/games/previews";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ game: string; edition: string }>; searchParams: Promise<{ from?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game: value, edition } = await params, { game } = await openGame(value), found = await findEdition(game, edition);
  return found?.open ? editionMetadata(found.row) : { title: "Puzzle not available", robots: { index: false, follow: false } };
}
export default async function NumberedPage({ params, searchParams }: Props) {
  const { game: value, edition } = await params, { game, hints, others } = await openGame(value), found = await findEdition(game, edition);
  if (!found) notFound();
  if (!found.open) return <WithdrawnPage game={game} />;
  return <EditionPage row={found.row} hints={hints} others={others} invited={(await searchParams).from === "friend"} />;
}
