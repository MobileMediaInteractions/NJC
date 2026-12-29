import { asc, eq, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumHomepageModules } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { writePremiumAudit } from "@/lib/njc-plus";
import { plusHomeArrangement, plusHomeFingerprint } from "@/lib/njc-plus-home-modules";

const moduleTypes = ["lead", "live_now", "breaking_takeover", "investigation", "video_spotlight", "series", "podcast", "latest", "most_watched", "most_listened", "most_read", "shows", "upcoming", "editors_picks", "continue_watching", "continue_listening", "recommended", "trial_promotion"] as const;
const input = z.object({
  id: z.uuid().optional(),
  moduleType: z.enum(moduleTypes),
  title: z.string().trim().max(120).default(""),
  eyebrow: z.string().trim().max(80).default(""),
  contentIds: z.array(z.uuid()).max(50).default([]),
  configuration: z.record(z.string(), z.unknown()).default({}),
  sortOrder: z.number().int().min(0).max(1_000).default(0),
  enabled: z.boolean().default(true),
  startsAt: z.iso.datetime().nullable().optional(),
  endsAt: z.iso.datetime().nullable().optional(),
});

export async function GET() {
  const viewer = await getStudioUser();
  if (!viewer) return NextResponse.json({ error: { code: "unauthorized", message: "Newsroom sign-in required" } }, { status: 401 });
  const data = hasDatabase() ? await getDb().select().from(premiumHomepageModules).orderBy(asc(premiumHomepageModules.sortOrder)) : [];
  return NextResponse.json({ data, meta: { apiVersion: "1" } });
}

export async function POST(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer || !["admin", "editor", "producer"].includes(viewer.role)) return NextResponse.json({ error: { code: "forbidden", message: "A publishing role is required to compose the NJC+ homepage" } }, { status: 403 });
  if (!hasDatabase()) return NextResponse.json({ error: { code: "service_not_configured", message: "Postgres is required" } }, { status: 503 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid_request", message: "Check the homepage module", details: parsed.error.flatten() } }, { status: 400 });
  const { id, startsAt, endsAt, ...fields } = parsed.data;
  const values = { ...fields, startsAt: startsAt ? new Date(startsAt) : null, endsAt: endsAt ? new Date(endsAt) : null, updatedByClerkId: viewer.id, updatedAt: new Date() };
  const [record] = id ? await getDb().update(premiumHomepageModules).set(values).where(eq(premiumHomepageModules.id, id)).returning() : await getDb().insert(premiumHomepageModules).values(values).returning();
  if (!record) return NextResponse.json({ error: { code: "not_found", message: "Homepage module not found" } }, { status: 404 });
  await writePremiumAudit({ request, actorClerkId: viewer.id, action: "homepage_module.saved", targetType: "homepage_module", targetId: record.id, metadata: { type: record.moduleType, enabled: record.enabled } });
  revalidatePath("/plus");
  revalidatePath("/studio/njc-plus");
  return NextResponse.json({ data: record, meta: { apiVersion: "1" } }, { status: id ? 200 : 201 });
}

/** Saves the whole arrangement at once, so a half-finished reorder is never on air. */
export async function PUT(request: Request) {
  const viewer = await getStudioUser();
  if (!viewer || !["admin", "editor", "producer"].includes(viewer.role)) return NextResponse.json({ error: { code: "forbidden", message: "A publishing role is required to arrange the NJC+ home page" } }, { status: 403 });
  if (!hasDatabase()) return NextResponse.json({ error: { code: "service_not_configured", message: "Postgres is required" } }, { status: 503 });
  const payload = await request.json().catch(() => null);
  const parsed = z.object({ modules: plusHomeArrangement, expected: z.string().max(200) }).safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: { code: "invalid_request", message: parsed.error.issues[0]?.message ?? "Check the arrangement" } }, { status: 400 });
  const saved = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('premium_homepage'))`);
    const current = await tx.select().from(premiumHomepageModules).orderBy(asc(premiumHomepageModules.sortOrder), asc(premiumHomepageModules.id));
    if (plusHomeFingerprint(current) !== parsed.data.expected) return null;
    const known = new Map(current.map((module) => [module.id, module]));
    const kept = parsed.data.modules.filter((module) => known.has(module.id)).map((module) => module.id);
    if (kept.length < current.length) await tx.delete(premiumHomepageModules).where(kept.length ? notInArray(premiumHomepageModules.id, kept) : undefined);
    const now = new Date();
    for (const [index, { startsAt, endsAt, ...module }] of parsed.data.modules.entries()) {
      const values = { ...module, sortOrder: index, startsAt: startsAt ? new Date(startsAt) : null, endsAt: endsAt ? new Date(endsAt) : null, updatedByClerkId: viewer.id, updatedAt: now };
      if (known.has(module.id)) await tx.update(premiumHomepageModules).set(values).where(eq(premiumHomepageModules.id, module.id));
      else await tx.insert(premiumHomepageModules).values(values);
    }
    // The previous arrangement is kept with the change so it can be put back.
    await writePremiumAudit({ tx, request, actorClerkId: viewer.id, action: "homepage.arranged", targetType: "homepage", targetId: "njc_plus", metadata: { previous: current.map(({ id, moduleType, title, contentIds, enabled, startsAt, endsAt }) => ({ id, moduleType, title, contentIds, enabled, startsAt, endsAt })) } });
    return tx.select().from(premiumHomepageModules).orderBy(asc(premiumHomepageModules.sortOrder), asc(premiumHomepageModules.id));
  });
  if (!saved) return NextResponse.json({ error: { code: "conflict", message: "Someone else changed the home page after you opened it. Reload to see their arrangement before saving yours." } }, { status: 409 });
  revalidatePath("/plus");
  revalidatePath("/studio/njc-plus", "layout");
  return NextResponse.json({ data: saved, meta: { apiVersion: "1", fingerprint: plusHomeFingerprint(saved) } });
}
