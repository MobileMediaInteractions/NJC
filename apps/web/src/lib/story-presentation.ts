import { z } from "zod";
import type { StoryPresentation } from "@harborline/contracts";

export const storyLayouts = ["standard", "longform", "photo", "video", "audio", "interview", "explainer"] as const;

export const storyLayoutLabels: Record<(typeof storyLayouts)[number], { name: string; use: string }> = {
  standard: { name: "Standard report", use: "News and updates" },
  longform: { name: "Long read", use: "Investigations and features" },
  photo: { name: "Photo essay", use: "Pictures lead, words support" },
  video: { name: "Video report", use: "The player opens the story" },
  audio: { name: "Audio report", use: "Listening opens the story" },
  interview: { name: "Interview", use: "Questions and answers" },
  explainer: { name: "Explainer", use: "Key points first" },
};

const httpsUrl = z.url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}, "Use a complete https:// address.");
const optionalText = (max: number) => z.string().trim().max(max).optional().transform((value) => value || undefined);
const optionalUrl = httpsUrl.optional().or(z.literal("").transform(() => undefined));

export const storyPresentationSchema = z.object({
  layout: z.enum(storyLayouts).default("standard"),
  imageCaption: optionalText(500),
  imageCredit: optionalText(160),
  videoCaptionsUrl: optionalUrl,
  audioUrl: optionalUrl,
  audioTitle: optionalText(160),
  transcript: optionalText(200_000),
  keyPoints: z.array(z.string().trim().min(1).max(280)).max(6).optional(),
  gallery: z.array(z.object({
    url: httpsUrl,
    alt: z.string().trim().min(3, "Describe every photograph.").max(300),
    caption: optionalText(500),
    credit: optionalText(160),
  })).max(40).optional(),
  timeline: z.array(z.object({
    when: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(200),
    detail: optionalText(1_000),
  })).max(60).optional(),
  sources: z.array(z.object({ label: z.string().trim().min(1).max(200), url: optionalUrl })).max(40).optional(),
  corrections: z.array(z.object({ at: z.iso.datetime({ offset: true }), text: z.string().trim().min(5).max(1_000) })).max(20).optional(),
  social: z.object({ headline: optionalText(140), summary: optionalText(220), imageUrl: optionalUrl, imageAlt: optionalText(300), focusX: z.number().int().min(0).max(100).optional(), focusY: z.number().int().min(0).max(100).optional() }).optional().transform((value) => (value && Object.values(value).some((item) => item !== undefined) ? value : undefined)),
}).superRefine((value, context) => {
  if (value.social?.imageUrl && !value.social.imageAlt) context.addIssue({ code: "custom", path: ["social", "imageAlt"], message: "Describe the share picture." });
  if (value.layout === "photo" && !value.gallery?.length) context.addIssue({ code: "custom", path: ["gallery"], message: "A photo essay needs at least one photograph." });
  if (value.layout === "audio" && !value.audioUrl) context.addIssue({ code: "custom", path: ["audioUrl"], message: "An audio report needs an audio file." });
});

/** Drops empty optional parts, and returns null when nothing differs from the classic treatment. */
export function compactStoryPresentation(value: z.infer<typeof storyPresentationSchema> | null | undefined): StoryPresentation | null {
  if (!value) return null;
  const entries = Object.entries(value).filter(([, item]) => item !== undefined && !(Array.isArray(item) && item.length === 0));
  const compact = JSON.parse(JSON.stringify(Object.fromEntries(entries))) as StoryPresentation;
  return entries.length === 1 && compact.layout === "standard" ? null : compact;
}

/** Stored rows are re-validated so a malformed record falls back instead of breaking the page. */
export function readStoryPresentation(value: unknown): StoryPresentation | undefined {
  if (!value) return undefined;
  const parsed = storyPresentationSchema.safeParse(value);
  if (!parsed.success) {
    console.error("Stored story presentation is invalid", parsed.error.issues.map((issue) => issue.path.join(".")));
    return undefined;
  }
  return compactStoryPresentation(parsed.data) ?? undefined;
}
