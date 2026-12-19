import { z } from "zod";

const nullableText = (max: number) => z.preprocess(
  (value) => value === undefined || value === null ? "" : value,
  z.string().trim().max(max),
).transform((value) => value || null);

const nullableHttpUrl = z.preprocess(
  (value) => value === undefined || value === null || value === "" ? null : value,
  z.string().trim().max(2048).url().refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "https:" || protocol === "http:";
    } catch {
      return false;
    }
  }, "Use an HTTP or HTTPS URL.").nullable(),
);

const nullableMediaId = z.preprocess(
  (value) => value === undefined || value === "" ? null : value,
  z.string().trim().min(1).max(100).nullable(),
);

export const projectInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120),
  slug: z.string().trim().min(1, "Slug is required.").max(80)
    .transform((value) => value.toLowerCase())
    .refine((value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), "Use lowercase letters, numbers, and hyphens in the slug."),
  category: z.string().trim().min(1, "Category is required.").max(60).default("General"),
  shortDescription: nullableText(500),
  fullDescription: nullableText(10_000),
  seoTitle: nullableText(70),
  seoDescription: nullableText(320),
  liveUrl: nullableHttpUrl,
  repositoryUrl: nullableHttpUrl,
  tags: z.array(z.string().trim().min(1).max(40)).max(30).transform((values) => [...new Set(values)]),
  featured: z.boolean(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  sortOrder: z.number().int().min(0).max(1_000_000),
  coverMediaId: nullableMediaId,
  galleryImages: z.array(z.object({
    mediaId: z.string().trim().min(1).max(100),
    altText: z.string().trim().max(250).transform((value) => value || null),
  })).max(30),
  expectedUpdatedAt: z.string().datetime().optional(),
}).superRefine((value, context) => {
  const ids = value.galleryImages.map((image) => image.mediaId);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["galleryImages"], message: "A gallery image can only be added once." });
  }
  if (value.coverMediaId && ids.includes(value.coverMediaId)) {
    context.addIssue({ code: "custom", path: ["galleryImages"], message: "Use an image as either the cover or a gallery image, not both." });
  }
});

export type ProjectInput = z.output<typeof projectInputSchema>;

export function slugifyProjectTitle(title: string): string {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
}
