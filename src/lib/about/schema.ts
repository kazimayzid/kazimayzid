import { z } from "zod";
import { defaultAboutContent as initialAboutContent } from "@/data/about-content";

export const ABOUT_CONTENT_KEY = "publicAbout";
export const ABOUT_MAX_SECTION_LABEL_LENGTH = 80;
export const ABOUT_MAX_HEADING_LENGTH = 120;
export const ABOUT_MAX_PARAGRAPH_LENGTH = 3000;
export const ABOUT_MAX_PARAGRAPHS = 12;

const text = (max = 160) => z.string().trim().max(max);
const required = (max: number, label: string) => text(max).min(1, `Enter ${label}.`);

export const educationSchema = z.object({
  degree: required(160, "a qualification"), institution: required(180, "an institution"),
  subject: text(), period: text(80), status: text(80), description: text(1000), visible: z.boolean(),
}).strict();

const detailsSchema = z.object({
  fullName: required(120, "a name"), title: required(120, "a professional title"),
  photoId: z.uuid().nullable(), intro: required(600, "a short introduction"),
  location: text(), languages: text(), focus: text(300), interests: text(300),
  education: z.array(educationSchema).max(20),
  journeyIntro: text(600), highlight: text(400), milestones: text(2000),
  currentFocus: text(1000), goals: text(1000), beyond: text(3000), showBeyond: z.boolean(),
  teaserHeading: required(120, "a teaser heading"), teaserDescription: required(500, "a teaser description"),
  teaserLabel: required(80, "a teaser button label"), showTeaser: z.boolean(),
}).strict();

export type AboutDetails = z.infer<typeof detailsSchema>;
export const defaultDetails: AboutDetails = {
  fullName: "Kazi Mayzid", title: "Full-stack Developer", photoId: null,
  intro: "I enjoy following a problem from the first sketch of an interface to the data and server logic behind it.",
  location: "", languages: "", focus: "", interests: "", education: [],
  journeyIntro: "", highlight: "", milestones: "", currentFocus: "", goals: "", beyond: "", showBeyond: false,
  teaserHeading: "A Little More About Me",
  teaserDescription: "Curious about the person behind the projects? Explore my background, education, interests, and the journey that continues to shape me as a developer.",
  teaserLabel: "Discover More About Me", showTeaser: true,
};

export const aboutContentSchema = z.object({
  details: detailsSchema.optional(),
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
