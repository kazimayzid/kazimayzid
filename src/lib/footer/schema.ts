import { z } from "zod";

export const FOOTER_SETTINGS_KEY = "publicFooter";

export const footerNavigationIds = ["banner", "about", "skills", "projects", "services", "contact"] as const;
export type FooterNavigationId = typeof footerNavigationIds[number];

const destinations: Record<FooterNavigationId, string[]> = {
  banner: ["/#banner", "/"],
  about: ["/#about"],
  skills: ["/#skills"],
  projects: ["/#projects", "/projects"],
  services: ["/#services"],
  contact: ["/#contact"],
};

export function isSafeFooterDestination(id: FooterNavigationId, value: string) {
  return destinations[id].includes(value);
}

const footerNavigationLinkSchema = z.object({
  id: z.enum(footerNavigationIds),
  label: z.string().trim().min(1, "Enter a navigation label.").max(40),
  href: z.string().trim().min(1).max(100),
  visible: z.boolean(),
}).superRefine((link, context) => {
  if (!isSafeFooterDestination(link.id, link.href)) {
    context.addIssue({ code: "custom", path: ["href"], message: "Choose a valid portfolio section destination." });
  }
});

export const footerSettingsSchema = z.object({
  enabled: z.boolean(),
  brandDescription: z.string().trim().max(240),
  mainVisible: z.boolean(),
  ctaEnabled: z.boolean(),
  ctaHeading: z.string().trim().min(1).max(100),
  ctaDescription: z.string().trim().max(240),
  ctaButtonLabel: z.string().trim().min(1).max(40),
  ctaDestination: z.enum(["/#contact", "/#projects", "/projects", "/#about"]),
  navigationEnabled: z.boolean(),
  navigationLinks: z.array(footerNavigationLinkSchema).length(footerNavigationIds.length),
  socialEnabled: z.boolean(),
  copyrightText: z.string().trim().min(1).max(120),
  includeCurrentYear: z.boolean(),
  creditVisible: z.boolean(),
  creditText: z.string().trim().max(100),
}).superRefine((value, context) => {
  const ids = value.navigationLinks.map((link) => link.id);
  if (new Set(ids).size !== ids.length || footerNavigationIds.some((id) => !ids.includes(id))) {
    context.addIssue({ code: "custom", path: ["navigationLinks"], message: "Keep one link for each portfolio section." });
  }
});

export type FooterSettings = z.infer<typeof footerSettingsSchema>;

export const defaultFooterSettings: FooterSettings = {
  enabled: true,
  brandDescription: "Building thoughtful digital experiences with modern web technology.",
  mainVisible: true,
  ctaEnabled: true,
  ctaHeading: "Let's build something great together.",
  ctaDescription: "Have a project in mind? Let's turn your ideas into meaningful digital experiences.",
  ctaButtonLabel: "Let's Talk",
  ctaDestination: "/#contact",
  navigationEnabled: true,
  navigationLinks: [
    { id: "banner", label: "Home", href: "/#banner", visible: true },
    { id: "about", label: "About", href: "/#about", visible: true },
    { id: "skills", label: "Skills", href: "/#skills", visible: true },
    { id: "projects", label: "Projects", href: "/#projects", visible: true },
    { id: "services", label: "Services", href: "/#services", visible: true },
    { id: "contact", label: "Contact", href: "/#contact", visible: true },
  ],
  socialEnabled: true,
  copyrightText: "All rights reserved to Kazi Mayzid.",
  includeCurrentYear: true,
  creditVisible: true,
  creditText: "Designed and built with care.",
};

export function parseFooterSettings(value: unknown): FooterSettings {
  const parsed = footerSettingsSchema.safeParse(value);
  if (!parsed.success) return defaultFooterSettings;
  return parsed.data;
}
