import type { AttachMediaSource } from "@harborline/media-player";

export function isHlsSource(src: string) {
  try {
    return new URL(src, "https://local.invalid").pathname.toLowerCase().endsWith(".m3u8");
  } catch {
    return false;
  }
}

/** Loads the streaming engine only for HLS. Native playback is the fallback, then an honest error. */
export const attachStreamingSource: AttachMediaSource = async (media, src) => {
  if (!isHlsSource(src)) return null;
  const { default: Hls } = await import("hls.js");
  if (!Hls.isSupported()) return null;
  const hls = new Hls({ capLevelToPlayerSize: true });
  let mediaRecoveries = 0;
  let fatal: ((code: number) => void) | null = null;
  hls.on(Hls.Events.ERROR, (_event, data) => {
    if (!data.fatal) return;
    if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
      mediaRecoveries += 1;
      hls.recoverMediaError();
      return;
    }
    // A manifest that never loaded is unavailable; a stream that dropped can be retried.
    fatal?.(data.type !== Hls.ErrorTypes.NETWORK_ERROR ? 3 : data.details.startsWith("manifest") ? 4 : 2);
  });
  hls.loadSource(src);
  hls.attachMedia(media);
  return {
    destroy: () => hls.destroy(),
    qualities: () => hls.levels.map((level, index) => ({ id: String(index), label: level.height ? `${level.height}p` : `${Math.round(level.bitrate / 1000)} kbps` })),
    selectQuality: (id) => { hls.currentLevel = id === null ? -1 : Number(id); },
    onQualitiesChange: (listener) => { hls.on(Hls.Events.MANIFEST_PARSED, listener); },
    onFatalError: (listener) => { fatal = listener; },
  };
};
