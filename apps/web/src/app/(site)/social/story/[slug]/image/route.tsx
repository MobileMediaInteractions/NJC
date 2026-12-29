import { getStoryBySlug } from "@/lib/content";
import { isCardFormat } from "@/lib/games/cards";
import { cardCache, missingCard, socialCard } from "@/lib/social/card";
import { cardPhoto } from "@/lib/social/photo";

export const runtime = "nodejs";

/** The picture for a published story. A story that has been taken down has no picture. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, asked = new URL(request.url).searchParams.get("format"), format = isCardFormat(asked) ? asked : "wide";
  let story: Awaited<ReturnType<typeof getStoryBySlug>>;
  try { story = await getStoryBySlug(slug); } catch (error) { console.error("A story’s share picture could not be read", error); return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }); }
  if (!story) return missingCard();
  const social = story.presentation?.social, source = social?.imageUrl ?? (story.image.endsWith("/garden-state-engraving.png") ? null : story.image);
  const photo = await cardPhoto(source), credit = social?.imageUrl ? undefined : story.presentation?.imageCredit;
  return socialCard({ headline: social?.headline || story.headline, section: story.categoryLabel, photo, credit, focus: { x: social?.focusX ?? 50, y: social?.focusY ?? 50 }, format, cache: cardCache });
}
