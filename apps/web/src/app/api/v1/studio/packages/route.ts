import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { getStudioUser } from "@/lib/auth";
import { isUniqueViolation, saveStoryPackage } from "@/lib/story-package-admin";
import { storyPackageInput } from "@/lib/story-package-input";
import { canPublishStory } from "@/lib/story-workflow";

const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

export async function POST(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer) return fail(401, "unauthorized", "Newsroom sign-in required");
  if (!canPublishStory(viewer.role)) return fail(403, "forbidden", "Only people who can publish stories can create packages");
  if (!hasDatabase()) return fail(503, "service_not_configured", "The newsroom database is not connected");
  const parsed = storyPackageInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_request", parsed.error.issues[0]?.message ?? "Check the package");
  try {
    const saved = await saveStoryPackage(parsed.data, viewer.id);
    revalidatePath(`/topics/${saved.slug}`);
    return NextResponse.json({ data: { id: saved.id, revision: saved.revision } }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(409, "slug_taken", "Another package already uses that address. Choose a different one.");
    console.error("Story package create failed", error);
    return fail(500, "save_failed", "The package could not be saved");
  }
}
