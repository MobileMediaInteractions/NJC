import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { replenish } from "@/lib/games/editions";
import { getGameSettings } from "@/lib/games/settings";
import { expireAccessCredits } from "@/lib/access-credits";
import { refreshAnalyticsArchives } from "@/lib/traffic-analytics";
import { publishDuePremiumContent } from "@/lib/njc-plus-publishing";
import { publishDueStories } from "@/lib/scheduled-publication";
import { getSiteConfiguration } from "@/lib/site-settings";

export async function GET(request: Request) {
  const startedAt = Date.now();
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasDatabase()) return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 503 });
  const now = new Date();
  const configuration = await getSiteConfiguration();
  const published = await publishDueStories(now);
  const premium = configuration.studio.automations.scheduledPublishing
    ? await publishDuePremiumContent(now)
    : { published: [], held: [] };
  const premiumPublished = premium.published;
  if (premiumPublished.length) revalidatePath("/plus", "layout");
  // Puzzles open by date without this. It only keeps the calendar full.
  const gamesFilled = await getGameSettings().then(({ settings }) => replenish(settings.inventoryDays, now)).catch((error) => { console.error("Games calendar could not be filled", error); return { created: 0, failed: ["calendar"] }; });
  const [archives, creditExpirations] = await Promise.all([
    configuration.studio.automations.analyticsArchives
      ? refreshAnalyticsArchives(now)
      : Promise.resolve({ created: 0, database: "connected" as const }),
    configuration.studio.automations.accessCreditExpiration
      ? expireAccessCredits(now)
      : Promise.resolve({ created: 0 }),
  ]);
  const successfullyPublished = published.filter((story) => story.outcome === "published");
  if (successfullyPublished.length) {
    revalidatePath("/");
    revalidatePath("/latest");
    revalidatePath("/api/v1/stories");
    revalidatePath("/feed.xml");
    revalidatePath("/sitemap.xml");
    revalidatePath("/news-sitemap.xml");
    for (const story of successfullyPublished) {
      revalidatePath(`/story/${story.slug}`);
      revalidatePath(`/category/${story.categorySlug}`);
    }
  }
  console.log(JSON.stringify({
    level: "info",
    message: "Daily newsroom maintenance completed",
    route: "/api/cron/publish-scheduled",
    requestId: request.headers.get("x-vercel-id"),
    published: successfullyPublished.length,
    blocked: published.filter((story) => story.outcome === "blocked").length,
    failed: published.filter((story) => story.outcome === "failed").length,
    premiumPublished: premiumPublished.length,
    premiumHeld: premium.held.length,
    gamesCreated: gamesFilled.created,
    gamesFailed: gamesFilled.failed.length,
    accessCreditExpirations: creditExpirations.created,
    analyticsArchivesCreated: archives.created,
    duration_ms: Date.now() - startedAt,
  }));
  return NextResponse.json({ ok: true, published: successfullyPublished.length, stories: published, premiumPublished: premiumPublished.length, premiumContent: premiumPublished, premiumHeld: premium.held, accessCreditExpirations: creditExpirations.created, analyticsArchives: archives.created });
}
