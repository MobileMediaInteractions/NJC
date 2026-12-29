import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@harborline/backend/db";
import { getStudioUser } from "@/lib/auth";
import { isUniqueViolation, MissingPackageError, saveStoryPackage, StalePackageError } from "@/lib/story-package-admin";
import { storyPackageInput } from "@/lib/story-package-input";
import { canPublishStory } from "@/lib/story-workflow";

const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer) return fail(401, "unauthorized", "Newsroom sign-in required");
  if (!canPublishStory(viewer.role)) return fail(403, "forbidden", "Only people who can publish stories can change packages");
  if (!hasDatabase()) return fail(503, "service_not_configured", "The newsroom database is not connected");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail(404, "not_found", "Package not found");
  const body = await request.json().catch(() => null);
  const parsed = storyPackageInput.safeParse(body);
  const revision = z.number().int().positive().safeParse(body?.expectedRevision);
  if (!parsed.success || !revision.success) return fail(400, "invalid_request", parsed.error?.issues[0]?.message ?? "Reload the package and try again");
  try {
    const saved = await saveStoryPackage(parsed.data, viewer.id, { id: id.data, expectedRevision: revision.data });
    revalidatePath("/topics", "layout");
    return NextResponse.json({ data: { id: saved.id, revision: saved.revision } });
  } catch (error) {
    if (error instanceof MissingPackageError) return fail(404, "not_found", "Package not found");
    if (error instanceof StalePackageError) return fail(409, "version_conflict", "Someone else changed this package after you opened it. Reload to see their version.");
    if (isUniqueViolation(error)) return fail(409, "slug_taken", "Another package already uses that address. Choose a different one.");
    console.error("Story package update failed", error);
    return fail(500, "save_failed", "The package could not be saved");
  }
}
