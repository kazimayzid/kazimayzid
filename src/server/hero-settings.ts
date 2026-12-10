import "server-only";

import { MediaProvider, MediaResourceType, Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { isPrivateHeroCvStorageKey } from "@/server/hero-cv";
import {
  defaultHeroSettings,
  HERO_SETTINGS_KEY,
  parseHeroSettingValue,
  socialLinkInputSchema,
} from "@/lib/hero-settings/schema";

type SettingsClient = Pick<PrismaClient, "siteSetting">;

export async function getHeroSettingValue(client: SettingsClient = getDb()) {
  const record = await client.siteSetting.findUnique({ where: { key: HERO_SETTINGS_KEY }, select: { value: true } });
  return record ? parseHeroSettingValue(record.value) : defaultHeroSettings;
}

export async function saveHeroSettingValue(
  value: ReturnType<typeof parseHeroSettingValue>,
  client: SettingsClient = getDb(),
) {
  const jsonValue = value as Prisma.InputJsonValue;
  return client.siteSetting.upsert({
    where: { key: HERO_SETTINGS_KEY },
    create: { key: HERO_SETTINGS_KEY, value: jsonValue },
    update: { value: jsonValue },
  });
}

export async function getCurrentHeroResume(currentCvResumeId: string | null) {
  if (!currentCvResumeId) return null;
  return getDb().resume.findUnique({ where: { id: currentCvResumeId }, include: { media: true } });
}

function toCvMetadata(resume: NonNullable<Awaited<ReturnType<typeof getCurrentHeroResume>>>) {
  return {
    id: resume.id,
    fileName: resume.media.originalFileName ?? resume.displayName,
    uploadedAt: resume.uploadedAt.toISOString(),
    isPublished: resume.isActive,
    size: resume.media.fileSize,
  };
}

export async function getAdminHeroSettings() {
  const db = getDb();
  const [value, socialLinks] = await Promise.all([
    getHeroSettingValue(db),
    db.socialLink.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  const currentResume = await getCurrentHeroResume(value.currentCvResumeId);
  return {
    cta: {
      primaryLabel: value.primaryLabel,
      primaryVisible: value.primaryVisible,
      secondaryLabel: value.secondaryLabel,
      secondaryVisible: value.secondaryVisible,
    },
    cv: currentResume ? toCvMetadata(currentResume) : null,
    socialLinks: socialLinks.map((link) => ({
      id: link.id,
      platform: /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(link.platform) ? link.platform.toLowerCase() : "other",
      label: link.label,
      url: link.url,
      isVisible: link.isVisible,
    })),
  };
}

export async function getPublicHeroSettings() {
  const db = getDb();
  const [value, socialLinks] = await Promise.all([
    getHeroSettingValue(db),
    db.socialLink.findMany({ where: { isVisible: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  const currentResume = await getCurrentHeroResume(value.currentCvResumeId);
  const cvAvailable = Boolean(currentResume?.isActive && currentResume.media.provider === MediaProvider.NEON &&
    currentResume.media.resourceType === MediaResourceType.RAW && currentResume.media.mimeType === "application/pdf" &&
    isPrivateHeroCvStorageKey(currentResume.media.storageKey));

  return {
    cta: {
      primaryLabel: value.primaryLabel,
      primaryVisible: value.primaryVisible,
      secondaryLabel: value.secondaryLabel,
      secondaryVisible: value.secondaryVisible && cvAvailable,
    },
    cvAvailable,
    socialLinks: socialLinks.flatMap((link) => {
      const parsed = socialLinkInputSchema.safeParse(link);
      return parsed.success ? [{
        platform: parsed.data.platform,
        label: parsed.data.label,
        href: parsed.data.url,
      }] : [];
    }),
  };
}

export function getCvDownloadName(fileName: string | null | undefined) {
  const source = fileName?.normalize("NFKC").split(/[\\/]/).at(-1) ?? "CV.pdf";
  const safe = source.replace(/[\u0000-\u001f\u007f"<>:|?*]/g, "_").trim().slice(0, 180);
  const stem = safe.replace(/\.pdf$/i, "").replace(/\.+$/g, "") || "CV";
  return `${stem}.pdf`;
}

