import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  ABOUT_CONTENT_KEY,
  applyAboutMutation,
  aboutContentSchema,
  defaultAboutContent,
  defaultAboutSetting,
  getAboutPublicationState,
  parseAboutSetting,
  type AboutContent,
  type AboutMutationIntent,
} from "@/lib/about/schema";
import { getDb } from "@/server/db";

type AboutSettingsClient = Pick<PrismaClient, "siteSetting">;
type PublicAboutClient = Pick<PrismaClient, "$queryRaw">;

async function readAboutSetting(client: AboutSettingsClient) {
  const record = await client.siteSetting.findUnique({
    where: { key: ABOUT_CONTENT_KEY },
    select: { value: true },
  });
  return record ? parseAboutSetting(record.value) : null;
}

export async function getPublicAboutContent(client: PublicAboutClient = getDb()) {
  const rows = await client.$queryRaw<Array<{ published: Prisma.JsonValue | null }>>`
    SELECT "value" -> 'published' AS "published"
    FROM "site_settings"
    WHERE "key" = ${ABOUT_CONTENT_KEY}
    LIMIT 1
  `;
  const published = aboutContentSchema.safeParse(rows[0]?.published);
  return published.success ? published.data : defaultAboutContent;
}

export async function getAdminAboutContent(client: AboutSettingsClient = getDb()) {
  const setting = await readAboutSetting(client);
  const current = setting ?? defaultAboutSetting;
  return {
    content: current.draft ?? current.published ?? defaultAboutContent,
    publicationState: getAboutPublicationState(current),
    hasStoredSetting: setting !== null,
  };
}

export async function saveAboutContent(
  content: AboutContent,
  intent: AboutMutationIntent,
  client: AboutSettingsClient = getDb(),
) {
  const current = (await readAboutSetting(client)) ?? { published: null, draft: null };
  const next = applyAboutMutation(current, content, intent);
  const value = next as Prisma.InputJsonValue;
  await client.siteSetting.upsert({
    where: { key: ABOUT_CONTENT_KEY },
    create: { key: ABOUT_CONTENT_KEY, value },
    update: { value },
  });
  return {
    content: next.draft ?? next.published ?? defaultAboutContent,
    publicationState: getAboutPublicationState(next),
    hasStoredSetting: true,
  };
}
