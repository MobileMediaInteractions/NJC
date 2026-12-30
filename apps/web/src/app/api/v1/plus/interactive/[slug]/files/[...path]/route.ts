import { cookies } from "next/headers";
import { gameFile, PASS_COOKIE, readPass } from "@/lib/interactive/pass";
import { passSecret, refuse, sendFile } from "@/lib/interactive/service";

export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ slug: string; path: string[] }> }) {
  const secret = passSecret(), pass = secret ? readPass((await cookies()).get(PASS_COOKIE)?.value, secret) : null, file = pass ? gameFile((await params).path) : null;
  if (!pass || !file) return refuse("not_found", "Not found", 404);
  return (await sendFile(pass.game, file, request.headers.get("range")).catch(() => null)) ?? refuse("not_found", "Not found", 404);
}
