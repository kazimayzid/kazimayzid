import { z } from "zod";

const optionalHttpsUrl = z.preprocess(
  (value) => value === "" || value === null ? undefined : value,
  z.string().trim().max(2048).url().refine((value) => {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }, "Use a valid HTTPS URL.").optional(),
);

const textItems = (maxItems: number, maxLength: number) => z.array(
  z.string().trim().min(1).max(maxLength),
).max(maxItems).transform((items) => [...new Set(items)]);

export const serviceInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120),
  slug: z.string().trim().min(1, "Slug is required.").max(80).transform((value) => value.toLowerCase())
    .refine((value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), "Use lowercase letters, numbers, and hyphens in the slug."),
  summary: z.string().trim().max(500),
  icon: z.string().trim().max(60),
  tier: z.enum(["core", "supporting"]),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  order: z.number().int().min(0).max(1_000_000),
  detail: z.object({
    offer: z.string().trim().max(10_000),
    problems: textItems(30, 500),
    deliverables: textItems(30, 500),
    projects: z.array(z.object({
      name: z.string().trim().min(1).max(120),
      liveUrl: optionalHttpsUrl,
      repoUrl: optionalHttpsUrl,
      note: z.string().trim().max(500).optional(),
    })).max(30),
    technologies: textItems(40, 60),
  }),
  expectedUpdatedAt: z.string().datetime().optional(),
});

export type ServiceInput = z.output<typeof serviceInputSchema>;

export function slugifyServiceTitle(title: string) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
}
