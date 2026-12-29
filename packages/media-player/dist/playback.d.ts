export type PlayerCommand = {
    type: "toggle-play";
} | {
    type: "seek-by";
    seconds: number;
} | {
    type: "seek-to-fraction";
    fraction: number;
} | {
    type: "volume-by";
    delta: number;
} | {
    type: "toggle-mute";
} | {
    type: "toggle-captions";
} | {
    type: "toggle-fullscreen";
} | {
    type: "toggle-theater";
} | {
    type: "speed-by";
    step: 1 | -1;
};
type KeyInput = {
    key: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
};
/**
 * Shortcuts apply only while focus is inside the player. `onControl` is true
 * when a button or slider has focus, so Space, arrows, Home and End keep
 * their native behaviour there.
 */
export declare function playerCommandForKey(input: KeyInput, onControl: boolean, seekStepSeconds?: number): PlayerCommand | null;
export declare function mediaErrorMessage(code: number | undefined, online?: boolean): "You are offline. Playback will continue when you reconnect." | "The connection dropped while this was loading." | "This file could not be decoded by your browser." | "This media is unavailable or your browser cannot play it." | "Playback stopped unexpectedly.";
/** A dropped connection is worth retrying unprompted; a bad file is not. */
export declare function shouldRetryAutomatically(code: number | undefined, attempts: number): boolean;
export declare function spokenMediaTime(seconds: number): string;
export {};
//# sourceMappingURL=playback.d.ts.map