import { hasDatabase } from "@harborline/backend/db";
import { isGameId } from "@/games/registry";
import { editionLabel } from "@/games/share-text";
import { gameCard, hubCard, isCardFormat } from "@/lib/games/cards";
import { findEdition } from "@/lib/games/editions";
import { readResultLink } from "@/lib/games/plays";
import { getGameSettings } from "@/lib/games/settings";

export const runtime = "nodejs";
const lasting = "public, max-age=86400, s-maxage=31536000, immutable";
/** Short, so a removed result or a withdrawn puzzle stops being served soon after. */
const brief = "public, max-age=60, s-maxage=300";
const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** /social/games/<version>/<format>/hub, /…/<game>/<edition> and /…/r/<token> */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [version, format, kind, key, ...rest] = (await params).path;
  if (!/^g\d+$/.test(version) || !isCardFormat(format) || rest.length || !kind) return missing();
  try {
    if (kind === "hub" && !key) return await hubCard(format, lasting);
    if (!key || !hasDatabase() || !(await getGameSettings()).settings.open) return missing();
    if (kind === "r") { const result = await readResultLink(key); return result ? await gameCard({ game: result.snapshot.game, label: editionLabel({ game: result.snapshot.game, number: result.edition.number, title: result.edition.title }), format, score: result.snapshot.score, cache: brief }) : missing(); }
    if (!isGameId(kind)) return missing();
    const found = await findEdition(kind, key);
    return found?.open ? await gameCard({ game: kind, label: editionLabel({ game: kind, number: found.row.number, title: found.row.title }), format, cache: brief }) : missing();
  } catch (error) {
    console.error("A games picture could not be drawn", error);
    return hubCard(format, "no-store").catch(missing);
  }
}
