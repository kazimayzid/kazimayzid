import { z } from "zod";
import { defaultAboutContent as initialAboutContent } from "@/data/about-content";

export const ABOUT_CONTENT_KEY = "publicAbout";
export const ABOUT_MAX_SECTION_LABEL_LENGTH = 80;
export const ABOUT_MAX_HEADING_LENGTH = 120;
export const ABOUT_MAX_PARAGRAPH_LENGTH = 3000;
export const ABOUT_MAX_PARAGRAPHS = 12;

export const aboutContentSchema = z.object({
  sectionLabel: z.string().trim().min(1, "Enter a section label.").max(ABOUT_MAX_SECTION_LABEL_LENGTH),
  heading: z.string().trim().min(1, "Enter a section heading.").max(ABOUT_MAX_HEADING_LENGTH),
  paragraphs: z.array(
    z.string().max(ABOUT_MAX_PARAGRAPH_LENGTH, `Each paragraph must be ${ABOUT_MAX_PARAGRAPH_LENGTH.toLocaleString()} characters or fewer.`)
      .refine((paragraph) => paragraph.trim().length > 0, "Paragraphs cannot be empty."),
  ).min(1, "Add at least one biography paragraph.").max(ABOUT_MAX_PARAGRAPHS, `Use no more than ${ABOUT_MAX_PARAGRAPHS} biography paragraphs.`),
}).strict();

export const aboutSettingSchema = z.object({
  published: aboutContentSchema.nullable(),
  draft: aboutContentSchema.nullable(),
}).strict().refine((setting) => setting.published !== null || setting.draft !== null, "About content must have a draft or published version.");

export const aboutMutationSchema = z.object({
  intent: z.enum(["DRAFT", "PUBLISH", "UNPUBLISH"]),
  content: aboutContentSchema,
}).strict();

export type AboutContent = z.infer<typeof aboutContentSchema>;
export type AboutSetting = z.infer<typeof aboutSettingSchema>;
export type AboutMutationIntent = z.infer<typeof aboutMutationSchema>["intent"];
export type AboutPublicationState = "DRAFT" | "PUBLISHED" | "PUBLISHED_WITH_DRAFT";

export const defaultAboutContent: AboutContent = initialAboutContent;

export const defaultAboutSetting: AboutSetting = { published: defaultAboutContent, draft: null };

export function parseAboutSetting(value: unknown): AboutSetting | null {
  const parsed = aboutSettingSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function getAboutPublicationState(setting: AboutSetting): AboutPublicationState {
  if (setting.published && setting.draft) return "PUBLISHED_WITH_DRAFT";
  return setting.published ? "PUBLISHED" : "DRAFT";
}

export function applyAboutMutation(
  current: AboutSetting,
  content: AboutContent,
  intent: AboutMutationIntent,
): AboutSetting {
  if (intent === "PUBLISH") return { published: content, draft: null };
  if (intent === "UNPUBLISH") return { published: null, draft: content };
  return { published: current.published, draft: content };
}
