import { GameBlocks } from "@/components/njc-plus/game-blocks";
import { Band } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { resolveNjcPlusSurface } from "@/lib/njc-plus";
import { loadPlusCatalog } from "@/lib/njc-plus-catalog";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import { plusMetadata } from "@/lib/social/pages";

export const generateMetadata = async () => plusMetadata("games", await isNjcPlusPublicEnabled());

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const surface = await resolveNjcPlusSurface({ preview: (await searchParams).preview });
  if (!surface.available) redirectUnavailableNjcPlus();
  const { titles } = await loadPlusCatalog(surface), games = titles.filter((title) => title.kind === "interactive");
  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} />
      <main id="main-content" className="plus-page plus-games">
        <header className="plus-page__head"><h1>Games</h1><p>{games.length ? "Stories you walk through at your own pace. More games are coming." : "Games are coming to NJC+. There’s nothing to play yet, but the blocks do turn."}</p></header>
        <Band title="Interactive films" items={games} studioPreview={surface.studioPreview} />
        <GameBlocks />
      </main>
    </>
  );
}
