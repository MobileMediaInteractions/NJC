export type MediaProgressEntry = {
  id: string;
  kind: "video" | "audio";
  title: string;
  href: string;
  poster: string | null;
  positionMs: number;
  durationMs: number;
  updatedAt: number;
};

export const MEDIA_PROGRESS_KEY = "njc:media-progress:v1";
export const MEDIA_PROGRESS_EVENT = "njc:media-progress";
const maxEntries = 20;

function isEntry(value: unknown): value is MediaProgressEntry {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && (item.kind === "video" || item.kind === "audio") && typeof item.title === "string" &&
    typeof item.href === "string" && item.href.startsWith("/") && !item.href.startsWith("//") &&
    (item.poster === null || typeof item.poster === "string") &&
    [item.positionMs, item.durationMs, item.updatedAt].every((number) => typeof number === "number" && Number.isFinite(number));
}

export function readMediaProgress(storage: Pick<Storage, "getItem">): MediaProgressEntry[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(MEDIA_PROGRESS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry).sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

/** Anything under ten seconds or effectively finished is not worth resuming. */
export function isResumable(entry: Pick<MediaProgressEntry, "positionMs" | "durationMs">) {
  return entry.positionMs >= 10_000 && entry.durationMs > 0 && entry.positionMs / entry.durationMs < 0.95;
}

export function writeMediaProgress(storage: Pick<Storage, "getItem" | "setItem">, entry: MediaProgressEntry) {
  const others = readMediaProgress(storage).filter((item) => item.id !== entry.id);
  storage.setItem(MEDIA_PROGRESS_KEY, JSON.stringify((isResumable(entry) ? [entry, ...others] : others).slice(0, maxEntries)));
}

export function removeMediaProgress(storage: Pick<Storage, "getItem" | "setItem">, id: string) {
  storage.setItem(MEDIA_PROGRESS_KEY, JSON.stringify(readMediaProgress(storage).filter((item) => item.id !== id)));
}
