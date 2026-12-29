import { getCategoryLabel } from "@/lib/content";
import { getPublicCommunityBulletin } from "@/lib/public-community";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { isCardFormat } from "@/lib/games/cards";
import { getPublicLiveEvent } from "@/lib/live-coverage";
import { getPremiumContentBySlug } from "@/lib/njc-plus";
import { cardCache, missingCard, socialCard, type SocialCard } from "@/lib/social/card";
import { isSocialPage, plusPages, socialPages, validCategories, type PlusPageId } from "@/lib/social/pages";
import { cardPhoto } from "@/lib/social/photo";
import { getPublicStaffProfileBySlug } from "@/lib/staff-profiles";
import { getPublishedTip } from "@/lib/published-tips";
import { getPublicPackage } from "@/lib/story-packages";

export const runtime = "nodejs";
type Drawn = Omit<SocialCard, "format" | "cache">;

/** Each kind reads the same public lookup as its page, so a page that is gone has no picture either. */
async function draw(kind: string, key: string): Promise<Drawn | null> {
  switch (kind) {
    case "page": return isSocialPage(key) ? { headline: socialPages[key].card } : null;
    case "section": return validCategories.includes(key) ? { headline: getCategoryLabel(key), section: "Section" } : null;
    case "author": { const found = await getPublicStaffProfileBySlug(key); return found ? { headline: found.name, section: "Reporting by", photo: await cardPhoto(found.avatarUrl) } : null; }
    case "topic": { const found = await getPublicPackage(key); return found ? { headline: found.title, section: "Continuing coverage" } : null; }
    case "live": { const found = await getPublicLiveEvent(key); return found ? { headline: found.title, section: "Live coverage", photo: await cardPhoto(found.heroImageUrl) } : null; }
    case "community": { const found = await getPublicCommunityBulletin(key); return found ? { headline: found.title, section: "In the community" } : null; }
    case "tip": { const found = await getPublishedTip(key); return found ? { headline: found.headline, section: "Sent in by a reader" } : null; }
    case "plus": {
      const open = await isNjcPlusPublicEnabled(), page = key.startsWith("page:") ? key.slice(5) : null;
      if (page !== null) return Object.hasOwn(plusPages, page) ? { headline: open && page !== "home" ? plusPages[page as PlusPageId][1] : plusPages.home[2], brand: "plus" } : null;
      const found = open ? await getPremiumContentBySlug(key) : null;
      return found ? { headline: found.title, brand: "plus", photo: await cardPhoto(found.socialImageUrl || found.presentation.backdropUrl || found.imageUrl) } : null;
    }
    default: return null;
  }
}
export async function GET(_request: Request, { params }: { params: Promise<{ version: string; format: string; kind: string; key: string }> }) {
  const { format, kind, key } = await params;
  if (!isCardFormat(format) || key.length > 200) return missingCard();
  const found = await draw(kind, key).catch((error) => { console.error("A share picture’s page could not be read", error); return undefined; });
  if (found === null) return missingCard();
  // The page exists but could not be read just now: a plain Courier card is better than a broken picture.
  try { return await socialCard({ ...(found ?? { headline: socialPages.home.card }), format, cache: found ? cardCache : "no-store" }); } catch (error) { console.error("A share picture could not be drawn", error); return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }); }
}
