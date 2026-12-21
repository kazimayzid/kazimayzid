import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { footerSettingsSchema, FOOTER_SETTINGS_KEY, defaultFooterSettings, parseFooterSettings, type FooterSettings } from "@/lib/footer/schema";
import { socialLinkInputSchema } from "@/lib/hero-settings/schema";
import { getDb } from "@/server/db";

type FooterSettingsClient = Pick<PrismaClient, "siteSetting" | "socialLink">;

export async function getFooterSettings(client: Pick<PrismaClient, "siteSetting"> = getDb()) {
  const record = await client.siteSetting.findUnique({ where: { key: FOOTER_SETTINGS_KEY }, select: { value: true } });
  return record ? parseFooterSettings(record.value) : defaultFooterSettings;
}

export async function saveFooterSettings(value: FooterSettings, client: Pick<PrismaClient, "siteSetting"> = getDb()) {
  const jsonValue = value as Prisma.InputJsonValue;
  return client.siteSetting.upsert({
    where: { key: FOOTER_SETTINGS_KEY },
    create: { key: FOOTER_SETTINGS_KEY, value: jsonValue },
    update: { value: jsonValue },
  });
}

export async function getAdminFooterSettings(client: FooterSettingsClient = getDb()) {
  const [record, socialLinks] = await Promise.all([
    client.siteSetting.findUnique({ where: { key: FOOTER_SETTINGS_KEY }, select: { value: true } }),
    client.socialLink.findMany({ where: { isVisible: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, platform: true, label: true, url: true, isVisible: true } }),
  ]);
  const settings = record ? parseFooterSettings(record.value) : defaultFooterSettings;
  return {
    settings,
    hasStoredSetting: record !== null,
    socialLinkCount: socialLinks.filter((link) => socialLinkInputSchema.safeParse({ ...link, platform: link.platform.toLowerCase() }).success).length,
  };
}

export type PublicFooterSocialLink = { platform: string; label: string; href: string };

export async function getPublicFooterData(client: FooterSettingsClient = getDb()) {
  try {
    const [settings, rows] = await Promise.all([
      getFooterSettings(client),
      client.socialLink.findMany({ where: { isVisible: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    ]);
    const socialLinks = settings.socialEnabled ? rows.flatMap((row) => {
      const parsed = socialLinkInputSchema.safeParse({ ...row, platform: row.platform.toLowerCase() });
      return parsed.success ? [{ platform: parsed.data.platform, label: parsed.data.label, href: parsed.data.url }] : [];
    }) : [];
    return { settings, socialLinks };
  } catch {
    return { settings: defaultFooterSettings, socialLinks: [] as PublicFooterSocialLink[] };
  }
}

export function parseFooterUpdate(value: unknown) {
  return footerSettingsSchema.safeParse(value);
}
