import { z } from "zod";
import { storyRichTextDocumentSchema } from "@/lib/story-rich-text";
import { storyPresentationSchema } from "@/lib/story-presentation";
import { STORY_NOTE_MAX_CHARACTERS } from "@/lib/story-notes";

export const storyInput = z.object({
  headline: z.string().trim().min(8, "Enter a headline with at least 8 characters.").max(180),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "The headline must produce a valid story URL."),
  dek: z.string().trim().min(10, "Enter a summary with at least 10 characters.").max(320),
  body: z.array(z.string().trim().min(1)).min(1, "Write at least one story paragraph."),
  richBody: storyRichTextDocumentSchema.nullable().optional(),
  includeWhyItMatters: z.boolean().default(false),
  includePublicNote: z.boolean().default(false),
  publicNoteType: z.enum(["editors_note", "reporting_note", "update_note"]).default("editors_note"),
  publicNote: z.string().trim().max(STORY_NOTE_MAX_CHARACTERS).default(""),
  categorySlug: z.enum(["local", "middlesex", "statehouse", "public-square", "opinion", "sports", "jersey-laurels", "investigates", "weather", "culture"]),
  categoryLabel: z.string().trim().min(2).max(80),
  location: z.string().trim().min(2, "Enter a dateline or location.").max(80),
  imageUrl: z.url("Lead image must be a valid URL.").optional().or(z.literal("")),
  imageAlt: z.string().max(240).optional(),
  imageAssetId: z.uuid().nullable().optional(),
  imageKind: z.enum(["editorial", "ai_placeholder"]).default("editorial"),
  tags: z.array(z.string().max(40)).max(20).default([]),
  seoTitle: z.string().max(70).optional().or(z.literal("")),
  seoDescription: z.string().max(180).optional().or(z.literal("")),
  canonicalUrl: z.url("Canonical URL must be a complete URL.").optional().or(z.literal("")),
  noIndex: z.boolean().default(false),
  bylineMode: z.enum(["account", "pseudonym"]).default("account"),
  isBreaking: z.boolean().default(false),
  isLive: z.boolean().optional(),
  isExclusive: z.boolean().optional(),
  isDeveloping: z.boolean().optional(),
  videoUrl: z.url("Video must be a complete https:// address.").refine((value) => value.startsWith("https://"), "Video must be a complete https:// address.").nullable().optional().or(z.literal("").transform(() => null)),
  presentation: storyPresentationSchema.nullable().optional(),
  /** The version the editor opened. When it is stale the save is refused, not merged. */
  expectedContentVersion: z.number().int().positive().optional(),
  status: z.enum(["draft", "review", "scheduled", "published"]),
  scheduledAt: z.iso.datetime().optional().or(z.literal("")),
  publishedAt: z.iso.datetime().optional().or(z.literal("")),
  publishedAtRiskAcknowledged: z.boolean().default(false),
  publishedAtChangeReason: z.string().trim().max(500).optional().or(z.literal("")),
}).superRefine((value, context) => {
  if (value.includePublicNote && value.publicNote.length < 10) {
    context.addIssue({
      code: "custom",
      path: ["publicNote"],
      message: "Write at least 10 characters for the public story note.",
    });
  }
  if (value.imageUrl && !value.imageAlt?.trim()) {
    context.addIssue({ code: "custom", path: ["imageAlt"], message: "Describe the lead image for readers using screen readers." });
  }
  if (value.presentation?.layout === "video" && !value.videoUrl) {
    context.addIssue({ code: "custom", path: ["videoUrl"], message: "A video report needs a video address." });
  }
  if (!value.imageUrl && value.imageAssetId) {
    context.addIssue({ code: "custom", path: ["imageAssetId"], message: "A selected media asset requires its image URL." });
  }
  if (value.imageKind === "ai_placeholder" && (!value.imageUrl || !value.imageAssetId)) {
    context.addIssue({ code: "custom", path: ["imageUrl"], message: "The generated placeholder must remain connected to its media-library record." });
  }
  if (value.publishedAt && value.status !== "published") {
    context.addIssue({
      code: "custom",
      path: ["publishedAt"],
      message: "A custom posted time can only be used when publishing.",
    });
  }
  if (value.publishedAt && !value.publishedAtRiskAcknowledged) {
    context.addIssue({
      code: "custom",
      path: ["publishedAtRiskAcknowledged"],
      message: "Acknowledge the reporting and transparency risk before changing the posted time.",
    });
  }
  if (value.publishedAt && (value.publishedAtChangeReason?.length ?? 0) < 10) {
    context.addIssue({
      code: "custom",
      path: ["publishedAtChangeReason"],
      message: "Document why the posted time must differ from the actual publication time.",
    });
  }
  if (value.publishedAt && new Date(value.publishedAt).getTime() > Date.now() + 5 * 60_000) {
    context.addIssue({
      code: "custom",
      path: ["publishedAt"],
      message: "Future publication times must use the scheduling workflow.",
    });
  }
  if (value.publishedAt && new Date(value.publishedAt) < new Date("1900-01-01T00:00:00.000Z")) {
    context.addIssue({
      code: "custom",
      path: ["publishedAt"],
      message: "The posted time cannot be earlier than 1900.",
    });
  }
});

export const storyTimestampInput = z.object({
  publishedAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  reason: z.string().trim().min(10, "Explain why the displayed timestamps must change.").max(500),
  acknowledgeReportingRisk: z.literal(true, {
    error: "Acknowledge the reporting and transparency risk before saving.",
  }),
}).superRefine((value, context) => {
  const publishedAt = new Date(value.publishedAt);
  const updatedAt = new Date(value.updatedAt);
  if (publishedAt.getTime() > Date.now() + 5 * 60_000) {
    context.addIssue({
      code: "custom",
      path: ["publishedAt"],
      message: "Future publication times must use the scheduling workflow.",
    });
  }
  if (publishedAt < new Date("1900-01-01T00:00:00.000Z")) {
    context.addIssue({
      code: "custom",
      path: ["publishedAt"],
      message: "The published time cannot be earlier than 1900.",
    });
  }
  if (updatedAt.getTime() > Date.now() + 5 * 60_000) {
    context.addIssue({
      code: "custom",
      path: ["updatedAt"],
      message: "The updated time cannot be in the future.",
    });
  }
  if (updatedAt < publishedAt) {
    context.addIssue({
      code: "custom",
      path: ["updatedAt"],
      message: "The updated time cannot be earlier than the published time.",
    });
  }
});

export type StoryInput = z.infer<typeof storyInput>;

export type StoryFieldErrors = Record<string, string[] | undefined>;

export function firstStoryError(fieldErrors: StoryFieldErrors) {
  for (const messages of Object.values(fieldErrors)) {
    if (messages?.[0]) return messages[0];
  }
  return "Check the highlighted story fields and try again.";
}
