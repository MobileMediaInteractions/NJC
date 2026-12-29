import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@harborline/backend/db";
import { writeApiAudit } from "@/lib/api-keys";
import { getStudioUser } from "@/lib/auth";
import { getPublishedStoriesByIds } from "@/lib/content";
import { getSiteConfigurationRecord, saveSiteConfiguration, StaleSiteConfigurationError, v3PresentationSchema } from "@/lib/site-settings";
import { canPublishStory } from "@/lib/story-workflow";

export const dynamic = "force-dynamic";
const input = z.object({ home: v3PresentationSchema.shape.home, expectedRevision: z.number().int().nonnegative(), note: z.string().trim().max(200).default("") });
const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

/** Saves only the homepage arrangement. Every other setting, including which design is live, stays with administrators. */
export async function PUT(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer) return fail(401, "unauthorized", "Newsroom sign-in required");
  if (!canPublishStory(viewer.role)) return fail(403, "forbidden", "Only people who can publish stories can arrange the homepage");
  if (!hasDatabase()) return fail(503, "service_not_configured", "The newsroom database is not connected");
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_request", parsed.error.issues[0]?.message ?? "Check the homepage arrangement");
  const { home, expectedRevision, note } = parsed.data;
  const wanted = [...new Set([...(home.leadStoryId ? [home.leadStoryId] : []), ...home.pinnedStoryIds, ...home.scheduledLeads.map((item) => item.storyId)])];
  const found = new Set((await getPublishedStoriesByIds(wanted)).map((story) => story.id));
  if (wanted.some((id) => !found.has(id))) return fail(409, "story_unavailable", "One of the chosen stories is no longer published. Remove it, then save again.");
  try {
    const { configuration } = await getSiteConfigurationRecord();
    const next = { ...configuration, presentation: { ...configuration.presentation, v3: { ...configuration.presentation.v3, home } } };
    const record = await saveSiteConfiguration(next, viewer.id, { expectedRevision, reason: note ? `Homepage: ${note}` : "Homepage arrangement updated", affectedPlatforms: ["web"], affectedFeatures: ["reader.presentation.v3"] });
    await writeApiAudit({ actorClerkId: viewer.id, event: "site.homepage_updated", request, metadata: { before: configuration.presentation.v3.home, after: home, configurationRevision: record.revision } });
    revalidatePath("/");
    return NextResponse.json({ data: home, meta: { apiVersion: "1", revision: record.revision } });
  } catch (error) {
    if (error instanceof StaleSiteConfigurationError) return fail(409, "stale_configuration", "Someone else changed the site since you opened this page. Reload to see their version, then make your change again.");
    console.error("Homepage save failed", { actorId: viewer.id, error });
    return fail(500, "save_failed", "The homepage could not be saved. Your changes are still on this screen.");
  }
}
