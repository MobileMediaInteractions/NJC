import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sameSite } from "@/lib/games/request";
import { PASS_COOKIE, PASS_MINUTES, writePass } from "@/lib/interactive/pass";
import { currentBuild, guardInteractive, passSecret, refuse, reply } from "@/lib/interactive/service";

export const runtime = "nodejs";
/** Checks the account, then opens this one game's files to this browser for a short while. The game asks again as it plays. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!sameSite(request)) return refuse("forbidden", "Open this from the site.", 403);
  const { slug } = await params, opened = await guardInteractive(request, slug); if (opened instanceof NextResponse) return opened;
  const secret = passSecret(), build = await currentBuild(opened.game); if (!secret || !build) return refuse("unavailable", "This isn’t ready to play yet.", 503);
  (await cookies()).set(PASS_COOKIE, writePass({ content: opened.content.id, game: opened.game, user: opened.user, until: Date.now() + PASS_MINUTES * 60_000 }, secret), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: `/api/v1/plus/interactive/${slug}/files`, maxAge: PASS_MINUTES * 60 });
  return reply({ files: `/api/v1/plus/interactive/${slug}/files/${build}`, minutes: PASS_MINUTES });
}
