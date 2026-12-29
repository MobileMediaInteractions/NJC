import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditionPage } from "@/components/games/edition-page";
import { todaysEdition } from "@/lib/games/editions";
import { openGame } from "@/lib/games/pages";
import { editionMetadata } from "@/lib/games/previews";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ game: string }> };

/** Today's puzzle. Its preview and its share link point at the numbered page, which never changes. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await openGame((await params).game), row = await todaysEdition(game);
  return row ? editionMetadata(row) : {};
}
export default async function TodayPage({ params }: Props) {
  const { game, hints, others } = await openGame((await params).game), row = await todaysEdition(game);
  if (!row) notFound();
  if (row.status === "withdrawn") { const { WithdrawnPage } = await import("@/components/games/withdrawn"); return <WithdrawnPage game={game} />; }
  return <EditionPage row={row} hints={hints} others={others} invited={false} />;
}
