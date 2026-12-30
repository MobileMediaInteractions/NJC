import { NextResponse } from "next/server";
import { hasDatabase } from "@harborline/backend/db";
import { sameSite } from "@/lib/games/request";
import { MAX_SAVE } from "@/lib/interactive/pass";
import { clearSave, guardInteractive, keepSave, keepSettings, readSave, refuse, reply } from "@/lib/interactive/service";

export const runtime = "nodejs";
type Context = { params: Promise<{ slug: string }> };
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
async function start(request: Request, { params }: Context) {
  if (request.method !== "GET" && !sameSite(request)) return refuse("forbidden", "Open this from the site.", 403);
  if (!hasDatabase()) return refuse("unavailable", "Saving isn’t available right now.", 503);
  return guardInteractive(request, (await params).slug);
}
async function body(request: Request) { const text = await request.text(); if (text.length > MAX_SAVE) return null; try { const value: unknown = JSON.parse(text); return object(value) ? value : null; } catch { return null; } }
export async function GET(request: Request, context: Context) { const opened = await start(request, context); return opened instanceof NextResponse ? opened : reply(await readSave(opened.user, opened.content.id)); }
export async function PUT(request: Request, context: Context) {
  const opened = await start(request, context); if (opened instanceof NextResponse) return opened;
  const sent = await body(request); if (!sent || !object(sent.save) || !Number.isInteger(sent.revision)) return refuse("invalid", "That save couldn’t be read.", 400);
  const kept = await keepSave(opened.user, opened.content.id, sent.save, sent.revision as number);
  if ("problem" in kept) return refuse("invalid", "That save couldn’t be read.", 400); return reply(kept, "conflict" in kept ? 409 : 200);
}
export async function PATCH(request: Request, context: Context) {
  const opened = await start(request, context); if (opened instanceof NextResponse) return opened;
  const sent = await body(request); if (!sent || !object(sent.settings) || JSON.stringify(sent.settings).length > 8_000) return refuse("invalid", "Those settings couldn’t be read.", 400);
  await keepSettings(opened.user, opened.content.id, sent.settings); return reply({ kept: true });
}
export async function DELETE(request: Request, context: Context) { const opened = await start(request, context); if (opened instanceof NextResponse) return opened; await clearSave(opened.user, opened.content.id); return reply({ cleared: true }); }
