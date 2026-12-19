import { z } from "zod";
import { isValidTelegramProfileUrl, isValidWhatsAppProfileUrl } from "@/data/public-contact";

export const HERO_SETTINGS_KEY = "publicHero";

export const heroCtaSchema = z.object({
  primaryLabel: z.string().trim().min(1, "Enter a label for the Projects button.").max(48),
  primaryVisible: z.boolean(),
  secondaryLabel: z.string().trim().min(1, "Enter a label for the CV button.").max(48),
  secondaryVisible: z.boolean(),
});

export const heroSettingValueSchema = heroCtaSchema.extend({
  currentCvResumeId: z.string().trim().min(1).max(100).nullable(),
});

export type HeroSettingValue = z.infer<typeof heroSettingValueSchema>;

export const defaultHeroSettings: HeroSettingValue = {
  primaryLabel: "View My Projects",
  primaryVisible: true,
  secondaryLabel: "Download CV",
  secondaryVisible: true,
  currentCvResumeId: null,
};

export const socialPlatforms = [
  "github",
  "linkedin",
  "email",
  "x",
  "instagram",
  "youtube",
  "facebook",
  "telegram",
  "whatsapp",
  "website",
  "other",
] as const;
const socialPlatformSchema = z.string().trim().toLowerCase().min(1).max(32)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Choose a supported platform.");

function isSafeSocialDestination(platform: string, destination: string) {
  if (platform === "email") {
    if (!destination.startsWith("mailto:")) return false;
    const address = destination.slice("mailto:".length);
    return /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(address);
  }

  if (platform === "whatsapp") return isValidWhatsAppProfileUrl(destination);
  if (platform === "telegram") return isValidTelegramProfileUrl(destination);

  try {
    const url = new URL(destination);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const socialLinkInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  platform: socialPlatformSchema,
  label: z.string().trim().min(1, "Add an accessible profile label.").max(80),
  url: z.string().trim().min(1).max(2048),
  isVisible: z.boolean(),
}).superRefine((value, context) => {
  if (!isSafeSocialDestination(value.platform, value.url)) {
    context.addIssue({ code: "custom", path: ["url"], message: value.platform === "email" ? "Use a valid email address with mailto:." : "Use a valid HTTPS profile URL." });
  }
});

export const heroSettingsUpdateSchema = z.object({
  cta: heroCtaSchema,
  socialLinks: z.array(socialLinkInputSchema).max(30),
}).superRefine((value, context) => {
  const ids = value.socialLinks.flatMap((link) => link.id ? [link.id] : []);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["socialLinks"], message: "A social profile can only appear once." });
  }

  const identities = value.socialLinks.map((link) => `${link.platform}\u0000${link.label.toLowerCase()}`);
  if (new Set(identities).size !== identities.length) {
    context.addIssue({ code: "custom", path: ["socialLinks"], message: "Profile labels must be unique for each platform." });
  }
  if (value.socialLinks.filter((link) => link.platform === "whatsapp").length > 1) {
    context.addIssue({ code: "custom", path: ["socialLinks"], message: "Only one WhatsApp contact link can be configured." });
  }
});

export function parseHeroSettingValue(value: unknown) {
  const result = heroSettingValueSchema.safeParse(value);
  return result.success ? result.data : defaultHeroSettings;
}

export { isSafeSocialDestination };
