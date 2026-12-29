import { z } from "zod";

export const storyPackageInput = z.object({
  title: z.string().trim().min(3, "Give the package a name of at least 3 characters.").max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens in the address.").max(90),
  summary: z.string().trim().max(400).default(""),
  status: z.enum(["draft", "published", "archived"]),
  items: z.array(z.object({ kind: z.enum(["story", "live"]), id: z.uuid(), note: z.string().trim().max(200).default("") })).max(40)
    .refine((items) => new Set(items.map((item) => `${item.kind}:${item.id}`)).size === items.length, "Each piece can appear once."),
}).superRefine((value, context) => {
  if (value.status === "published" && value.items.length < 2) context.addIssue({ code: "custom", path: ["items"], message: "Add at least two pieces before publishing the package." });
});
export type StoryPackageInput = z.infer<typeof storyPackageInput>;

export function packageSlug(title: string) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "");
}
