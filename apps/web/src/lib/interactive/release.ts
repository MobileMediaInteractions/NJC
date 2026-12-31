import { isInteractiveId } from "@/lib/interactive/registry";

/** What may be put into private storage as part of a game, and under which name. Safe to import in the browser. */
export const gameFileTypes: Record<string, string> = { js: "text/javascript", json: "application/json", glb: "model/gltf-binary", webp: "image/webp", png: "image/png", jpg: "image/jpeg", ogg: "audio/ogg", flac: "audio/flac", mp4: "video/mp4" };
export const MAX_GAME_FILE = 60 * 1024 * 1024, MAX_GAME_FILES = 1200;
export const isBuild = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{12}$/.test(value);
/** The storage name of one file, or null if it isn't one a game may have. */
export function gameFile(game: string, build: string, path: string) {
  const parts = path.split("/"), type = gameFileTypes[path.split(".").at(-1) ?? ""];
  if (!isInteractiveId(game) || !isBuild(build) || !type || parts.length > 8 || !parts.every((part) => /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/.test(part))) return null;
  return { pathname: `interactive/${game}/${build}/${path}`, type };
}
export function readGameFile(pathname: string) { const [, game, build, ...rest] = pathname.split("/"); const file = game && build ? gameFile(game, build, rest.join("/")) : null; return file?.pathname === pathname ? file : null; }
