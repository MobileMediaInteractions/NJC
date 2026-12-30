"use client";

import { useRouter } from "next/navigation";
import { MediaPlayer, type PlatformIntroPresentation, type TimelineSegment } from "@harborline/media-player";
import { canReadSound, SignalField } from "@/components/njc-plus/signal-field";
import { attachStreamingSource, isHlsSource } from "@/lib/streaming-source";

type Props = {
  /** Null for trailers, which keep no viewing history. */
  contentId: string | null;
  kind: "video" | "audio";
  src: string;
  poster?: string | null;
  captionsUrl?: string | null;
  title: string;
  initialPositionMs?: number;
  timelineSegments?: TimelineSegment[];
  platformIntro?: PlatformIntroPresentation | null;
  previewDisclaimer?: string | null;
  live?: boolean;
  autoPlay?: boolean;
  onPosition?: (positionMs: number, completed: boolean) => void;
  next?: { title: string; href: string; image: string | null } | null;
};

export function NjcPlusMediaPlayer({ contentId, kind, src, poster, captionsUrl, title, initialPositionMs = 0, timelineSegments = [], platformIntro = null, previewDisclaimer = null, live, autoPlay, onPosition, next }: Props) {
  const router = useRouter();
  return (
    <MediaPlayer
      contentId={contentId ?? "trailer"}
      kind={kind}
      src={src}
      poster={poster}
      captionsUrl={captionsUrl}
      title={title}
      initialPositionMs={initialPositionMs}
      timelineSegments={timelineSegments}
      platformIntro={platformIntro}
      previewNotice={previewDisclaimer ? { title: "Private preview", body: previewDisclaimer } : null}
      branding={{ title: "NJC+", subtitle: "" }}
      artist="NJC+"
      artwork={poster}
      attachSource={isHlsSource(src) ? attachStreamingSource : undefined}
      live={live}
      // Lets the listening visual read the sound. Asked for only where the file's host is known to allow it.
      crossOrigin={kind === "audio" && src.startsWith("http") && canReadSound(src) ? "anonymous" : undefined}
      slots={kind === "audio" ? { audioIdentity: () => <><SignalField src={src} /><p className="signal-field__title">{title}</p></> } : undefined}
      autoPlay={autoPlay}
      next={next ? { title: next.title, image: next.image, onPlay: () => router.push(next.href) } : null}
      style={{
        "--harbor-media-accent": "var(--plus-lime)",
        "--harbor-media-ink": "var(--plus-ink)",
        "--harbor-media-muted": "var(--plus-muted)",
      } as React.CSSProperties}
      onProgress={contentId && !live ? async (progress) => {
        onPosition?.(progress.positionMs, progress.completed);
        await fetch("/api/v1/plus/progress", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentId: progress.contentId, positionMs: progress.positionMs, durationMs: progress.durationMs, completed: progress.completed, devicePlatform: "web" }),
          keepalive: true,
        }).catch(() => undefined);
      } : undefined}
    />
  );
}
