import { upload } from "@vercel/blob/client";

/** The largest file each upload address accepts. Nothing over 2 GB is ever taken. */
export const uploadLimits = { public: 500 * 1024 * 1024, private: 2 * 1024 * 1024 * 1024 } as const;
const digestLimit = 256 * 1024 * 1024;

export function describeBytes(value: number) {
  if (value <= 0) return "0 MB";
  const units = ["B", "KB", "MB", "GB"], index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), 3);
  return `${(value / 1024 ** index).toFixed(index > 1 ? 1 : 0).replace(/\.0$/, "")} ${units[index]}`;
}
export function uploadProblem(file: { size: number }, visibility: keyof typeof uploadLimits) {
  if (!file.size) return "The file is empty.";
  if (file.size > uploadLimits[visibility]) return `The file is ${describeBytes(file.size)}. Files here can be up to ${describeBytes(uploadLimits[visibility])}. Export a smaller copy, or put it on YouTube and paste the link.`;
  return null;
}

/** Sends a file straight to storage from the browser. The media library records it when it arrives. */
export async function uploadStudioFile(file: File, visibility: keyof typeof uploadLimits, onProgress: (percentage: number) => void) {
  const problem = uploadProblem(file, visibility);
  if (problem) throw new Error(problem);
  // Reading a very large film into memory to fingerprint it can close the tab, so only smaller files get one.
  const sha256 = file.size > digestLimit ? undefined : [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))].map((value) => value.toString(16).padStart(2, "0")).join("");
  return upload(`${visibility === "private" ? "preview-media" : "media"}/${file.name}`, file, {
    access: visibility, handleUploadUrl: visibility === "private" ? "/api/v1/studio/media/private-client-upload" : "/api/v1/studio/media/client-upload",
    clientPayload: JSON.stringify({ filename: file.name, sha256, source: "media-library" }), multipart: file.size > 50 * 1024 * 1024, onUploadProgress: ({ percentage }) => onProgress(percentage),
  });
}

/** Length of a video or recording the browser can read, without uploading it. */
export function mediaLength(file: File) {
  return new Promise<number | null>((resolve) => {
    const media = document.createElement(file.type.startsWith("audio/") ? "audio" : "video"), address = URL.createObjectURL(file);
    const finish = (value: number | null) => { clearTimeout(timer); URL.revokeObjectURL(address); media.removeAttribute("src"); resolve(value); };
    const timer = setTimeout(() => finish(null), 8_000);
    media.preload = "metadata";
    media.onloadedmetadata = () => finish(Number.isFinite(media.duration) ? Math.round(media.duration * 1_000) : null);
    media.onerror = () => finish(null);
    media.src = address;
  });
}
