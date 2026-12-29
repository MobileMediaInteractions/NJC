export type PlayerCommand =
  | { type: "toggle-play" }
  | { type: "seek-by"; seconds: number }
  | { type: "seek-to-fraction"; fraction: number }
  | { type: "volume-by"; delta: number }
  | { type: "toggle-mute" }
  | { type: "toggle-captions" }
  | { type: "toggle-fullscreen" }
  | { type: "toggle-theater" }
  | { type: "speed-by"; step: 1 | -1 };

type KeyInput = { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };

/**
 * Shortcuts apply only while focus is inside the player. `onControl` is true
 * when a button or slider has focus, so Space, arrows, Home and End keep
 * their native behaviour there.
 */
export function playerCommandForKey(input: KeyInput, onControl: boolean, seekStepSeconds = 10): PlayerCommand | null {
  if (input.ctrlKey || input.metaKey || input.altKey) return null;
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;
  if (!onControl) {
    if (key === " ") return { type: "toggle-play" };
    if (key === "ArrowLeft") return { type: "seek-by", seconds: -5 };
    if (key === "ArrowRight") return { type: "seek-by", seconds: 5 };
    if (key === "ArrowUp") return { type: "volume-by", delta: 0.1 };
    if (key === "ArrowDown") return { type: "volume-by", delta: -0.1 };
    if (key === "Home") return { type: "seek-to-fraction", fraction: 0 };
    if (key === "End") return { type: "seek-to-fraction", fraction: 1 };
  }
  if (key === "k") return { type: "toggle-play" };
  if (key === "j") return { type: "seek-by", seconds: -seekStepSeconds };
  if (key === "l") return { type: "seek-by", seconds: seekStepSeconds };
  if (key === "m") return { type: "toggle-mute" };
  if (key === "c") return { type: "toggle-captions" };
  if (key === "f") return { type: "toggle-fullscreen" };
  if (key === "t") return { type: "toggle-theater" };
  if (key === ">") return { type: "speed-by", step: 1 };
  if (key === "<") return { type: "speed-by", step: -1 };
  if (/^[0-9]$/.test(key)) return { type: "seek-to-fraction", fraction: Number(key) / 10 };
  return null;
}

export function mediaErrorMessage(code: number | undefined, online = true) {
  if (!online) return "You are offline. Playback will continue when you reconnect.";
  if (code === 2) return "The connection dropped while this was loading.";
  if (code === 3) return "This file could not be decoded by your browser.";
  if (code === 4) return "This media is unavailable or your browser cannot play it.";
  return "Playback stopped unexpectedly.";
}

/** A dropped connection is worth retrying unprompted; a bad file is not. */
export function shouldRetryAutomatically(code: number | undefined, attempts: number) {
  return code === 2 && attempts < 2;
}

export function spokenMediaTime(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const parts = [[Math.floor(total / 3600), "hour"], [Math.floor((total % 3600) / 60), "minute"], [total % 60, "second"]] as const;
  const spoken = parts.filter(([value]) => value > 0).map(([value, unit]) => `${value} ${unit}${value === 1 ? "" : "s"}`);
  return spoken.join(" ") || "0 seconds";
}
