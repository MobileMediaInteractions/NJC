import { z } from "zod";
import { interactiveIds } from "@/lib/interactive/registry";
import type { premiumContent } from "@harborline/backend/schema";

export const premiumContentKinds = [
  "story", "article", "video", "show", "episode", "clip", "series",
  "miniseries", "podcast", "podcast_episode", "investigation",
  "documentary", "live", "audio", "collection", "topic", "breaking", "film", "interactive",
] as const;

export const premiumContentStatuses = [
  "draft", "review", "approved", "scheduled", "published", "unpublished", "archived",
] as const;

export const premiumPaywallPolicies = [
  "free", "registration", "njc_plus", "specific_tier", "direct_payment",
  "access_credits", "money_or_credits", "rental", "promotion",
] as const;

export const premiumTimelineSegmentTypes = ["intro", "recap", "chapter", "credits", "custom"] as const;

export const premiumTimelineSegmentInput = z.object({
  id: z.uuid().optional(),
  segmentType: z.enum(premiumTimelineSegmentTypes),
  startMs: z.number().int().min(0).max(604_800_000),
  endMs: z.number().int().min(1).max(604_800_000),
  internalName: z.string().trim().max(120).nullable().optional(),
  viewerLabel: z.string().trim().max(50).nullable().optional(),
  skippable: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
}).superRefine((value, context) => {
  if (value.endMs <= value.startMs) {
    context.addIssue({ code: "custom", path: ["endMs"], message: "Segment end must be after its start" });
  }
  if (value.segmentType === "custom" && !value.internalName) {
    context.addIssue({ code: "custom", path: ["internalName"], message: "Custom segments require an internal name" });
  }
  if (value.segmentType === "chapter" && !value.viewerLabel) {
    context.addIssue({ code: "custom", path: ["viewerLabel"], message: "Chapters need a name viewers can see" });
  }
  if (value.skippable && value.segmentType === "custom" && !value.viewerLabel) {
    context.addIssue({ code: "custom", path: ["viewerLabel"], message: "Skippable custom segments require a viewer label" });
  }
});

export const premiumPreviewQuestionInput = z.object({
  id: z.uuid().optional(),
  prompt: z.string().trim().min(3).max(500),
  questionType: z.enum(["rating", "multiple_choice", "yes_no", "free_response"]),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  sortOrder: z.number().int().min(0).max(1_000).default(0),
}).superRefine((value, context) => {
  if (value.questionType === "multiple_choice" && value.options.length < 2) {
    context.addIssue({ code: "custom", path: ["options"], message: "Multiple choice questions require at least two choices" });
  }
});

export const premiumPreviewConfigurationInput = z.object({
  enabled: z.boolean(),
  disclaimer: z.string().trim().min(40).max(2_000),
  opensAt: z.iso.datetime().nullable().optional(),
  expiresAt: z.iso.datetime().nullable().optional(),
  questions: z.array(premiumPreviewQuestionInput).max(50).default([]),
}).superRefine((value, context) => {
  if (value.opensAt && value.expiresAt && new Date(value.expiresAt) <= new Date(value.opensAt)) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Preview expiration must be after its opening" });
  }
});

/** Kinds that hold other titles. They are published without media of their own. */
export const premiumContainerKinds = ["show", "series", "miniseries", "podcast", "collection", "topic"] as const;

/** Slugs that belong to NJC+ destinations, so a title can never hide one. */
export const reservedPremiumSlugs = [
  "account", "collections", "coming-soon", "courier-cut", "discover", "documentaries", "films", "games", "history", "invite",
  "join", "listen", "live", "my-list", "originals", "podcasts", "reporting", "search", "shows", "watch",
] as const;

/** What a promotional piece on a title's page is called. The first two are trailers; the rest are listed under More. */
export const premiumExtraTypes = ["trailer", "teaser", "clip", "behind_the_scenes", "interview", "promo"] as const;
export type PremiumExtraType = (typeof premiumExtraTypes)[number];
export const premiumExtraNames: Record<PremiumExtraType, string> = { trailer: "Trailer", teaser: "Teaser", clip: "Clip", behind_the_scenes: "Behind the scenes", interview: "Interview", promo: "Promo" };
export function isTrailerExtra(type: string | null | undefined) { return type === "trailer" || type === "teaser"; }

const optionalUrl = z.url().or(z.literal("")).nullable().optional().transform((value) => value || null);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional().transform((value) => value || null);

/** Media still held privately is addressed through Studio. It can be saved, never published. */
const privateStudioMedia = /^\/api\/v1\/studio\/media\/[0-9a-f-]{36}\/content$/;
const mediaAddress = z.url().or(z.literal("")).or(z.string().regex(privateStudioMedia));

export const premiumPresentationInput = z.object({
  titleLogoUrl: optionalUrl,
  titleLogoAlt: optionalText(160),
  backdropUrl: optionalUrl,
  backdropAlt: optionalText(240),
  posterUrl: optionalUrl,
  posterAlt: optionalText(240),
  trailerUrl: optionalUrl,
  trailerPosterUrl: optionalUrl,
  trailerCaptionsUrl: optionalUrl,
  previewUrl: optionalUrl,
  credits: z.array(z.object({ name: z.string().trim().min(1).max(120), role: z.string().trim().min(1).max(120) })).max(120).default([]),
  contentNotes: optionalText(300),
  language: optionalText(80),
  audioDescription: z.boolean().default(false),
  signLanguage: z.boolean().default(false),
  specialReport: z.boolean().default(false),
  releaseNote: optionalText(120),
  storyIds: z.array(z.uuid()).max(24).default([]),
  companionToIds: z.array(z.uuid()).max(24).default([]),
  extraType: z.enum(premiumExtraTypes).nullable().default(null),
  experienceId: z.enum(interactiveIds).nullable().default(null),
  exclusiveUntil: z.iso.datetime().nullable().default(null),
  freeFrom: z.iso.datetime().nullable().default(null),
  freeUntil: z.iso.datetime().nullable().default(null),
}).superRefine((value, context) => {
  if (value.titleLogoUrl && !value.titleLogoAlt) context.addIssue({ code: "custom", path: ["titleLogoAlt"], message: "Write out the words in the title artwork" });
});

/** What still has to be finished before a title can go out. Used when saving and again when a schedule comes due. */
export function premiumPublishProblems(value: {
  kind: string; body: string[]; mediaUrl?: string | null; imageUrl?: string | null; imageAlt?: string | null; summary: string; presentation?: { experienceId?: string | null } | null;
}) {
  const problems: Array<{ path: "body" | "mediaUrl" | "imageAlt" | "summary"; message: string }> = [];
  const container = (premiumContainerKinds as readonly string[]).includes(value.kind);
  const hasBody = value.body.some((paragraph) => paragraph.trim());
  if (!container) {
    if (["investigation", "breaking"].includes(value.kind)) {
      if (!value.mediaUrl && !hasBody) problems.push({ path: "body", message: "Add article copy or a media source before publishing" });
    } else if (value.kind === "interactive") {
      if (!value.presentation?.experienceId) problems.push({ path: "mediaUrl", message: "Choose which game this page opens before publishing" });
    } else if (premiumKindFormat(value.kind) === "article") {
      if (!hasBody) problems.push({ path: "body", message: "Published written content requires article copy" });
    } else if (!value.mediaUrl) {
      problems.push({ path: "mediaUrl", message: "Published audio and video require a media source" });
    }
  }
  if (value.mediaUrl && privateStudioMedia.test(value.mediaUrl)) problems.push({ path: "mediaUrl", message: "The media file is still private. Choose a public release file before publishing" });
  if (value.imageUrl && !value.imageAlt?.trim()) problems.push({ path: "imageAlt", message: "Lead media requires accessible alternative text" });
  return problems;
}

export const premiumContentInput = z.object({
  kind: z.enum(premiumContentKinds),
  status: z.enum(premiumContentStatuses).default("draft"),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(3).max(240),
  eyebrow: z.string().trim().max(80).default("NJC+"),
  summary: z.string().trim().max(600).default(""),
  body: z.array(z.string().trim().max(20_000)).max(250).default([]),
  parentId: z.uuid().nullable().optional(),
  seasonNumber: z.number().int().min(0).max(999).nullable().optional(),
  episodeNumber: z.number().int().min(0).max(9_999).nullable().optional(),
  durationMs: z.number().int().min(0).max(604_800_000).nullable().optional(),
  imageAssetId: z.uuid().nullable().optional(),
  imageUrl: z.url().or(z.literal("")).nullable().optional(),
  imageAlt: z.string().trim().max(240).nullable().optional(),
  mediaAssetId: z.uuid().nullable().optional(),
  mediaUrl: mediaAddress.nullable().optional(),
  mediaMimeType: z.string().trim().max(100).nullable().optional(),
  captionsUrl: z.url().or(z.literal("")).nullable().optional(),
  transcript: z.string().max(500_000).nullable().optional(),
  authors: z.array(z.object({ id: z.string().optional(), name: z.string().min(1).max(100), role: z.string().max(100).optional() })).max(30).default([]),
  speakers: z.array(z.object({ name: z.string().min(1).max(100), role: z.string().max(100).optional() })).max(100).default([]),
  categories: z.array(z.string().min(1).max(80)).max(30).default([]),
  tags: z.array(z.string().min(1).max(80)).max(80).default([]),
  relatedIds: z.array(z.uuid()).max(80).default([]),
  paywallPolicy: z.enum(premiumPaywallPolicies).default("njc_plus"),
  requiredTierIds: z.array(z.uuid()).max(20).default([]),
  previewSeconds: z.number().int().min(0).max(86_400).default(0),
  rentalHours: z.number().int().min(1).max(8_760).nullable().optional(),
  commentsEnabled: z.boolean().default(false),
  isLive: z.boolean().default(false),
  isBreaking: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isOriginal: z.boolean().default(false),
  globalIntroEnabled: z.boolean().default(true),
  seoTitle: z.string().trim().max(180).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  socialImageUrl: z.url().or(z.literal("")).nullable().optional(),
  noIndex: z.boolean().default(false),
  scheduledAt: z.iso.datetime().nullable().optional(),
  presentation: premiumPresentationInput.optional(),
  announced: z.boolean().optional(),
  availableFrom: z.iso.datetime().nullable().optional(),
  availableUntil: z.iso.datetime().nullable().optional(),
}).superRefine((value, context) => {
  const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
  if ((reservedPremiumSlugs as readonly string[]).includes(value.slug)) issue("slug", "That address belongs to an NJC+ page. Choose another.");
  if (value.status === "scheduled" && !value.scheduledAt) issue("scheduledAt", "Scheduled content requires a publish date and time");
  if (value.availableFrom && value.availableUntil && new Date(value.availableUntil) <= new Date(value.availableFrom)) {
    issue("availableUntil", "The last day available must be after the first");
  }
  if (value.status === "published" || value.status === "scheduled") {
    for (const problem of premiumPublishProblems(value)) issue(problem.path, problem.message);
  } else if (value.imageUrl && !value.imageAlt?.trim()) {
    issue("imageAlt", "Lead media requires accessible alternative text");
  }
});

/** On the coming soon list: announced, still wanted, and not yet open to viewers. */
export function isUpcomingPremiumContent(record: { announced: boolean; status: string; archivedAt?: Date | null; availableFrom?: Date | null }, now = new Date()) {
  return record.announced && record.status !== "archived" && !record.archivedAt && (record.status !== "published" || Boolean(record.availableFrom && record.availableFrom > now));
}

export type PremiumContentInput = z.infer<typeof premiumContentInput>;
export type PremiumContentRecord = typeof premiumContent.$inferSelect;
export type PremiumTimelineSegmentInput = z.infer<typeof premiumTimelineSegmentInput>;
export type PremiumPreviewConfigurationInput = z.infer<typeof premiumPreviewConfigurationInput>;

const visualKinds = new Set(["film", "video", "show", "episode", "clip", "series", "miniseries", "investigation", "documentary", "live", "breaking"]);
const audioKinds = new Set(["audio", "podcast", "podcast_episode"]);

export function premiumKindLabel(kind: string) {
  if (kind === "podcast_episode") return "Podcast episode";
  if (kind === "interactive") return "Interactive film";
  return kind.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function premiumStatusLabel(status: string) {
  return { draft: "Draft", review: "In review", approved: "Approved", scheduled: "Scheduled", published: "Published", unpublished: "Taken down", archived: "Archived" }[status] ?? status;
}

export function premiumKindFormat(kind: string) {
  if (audioKinds.has(kind)) return "audio" as const;
  if (visualKinds.has(kind)) return "video" as const;
  if (kind === "interactive") return "interactive" as const;
  return "article" as const;
}
