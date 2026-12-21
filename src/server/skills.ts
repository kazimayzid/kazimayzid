import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";
import { getMissingSkillDefinitions, normalizeSkillFlow } from "@/lib/skills/flow";
import { getDb } from "@/server/db";

type SkillClient = Pick<PrismaClient, "skill">;
type SkillMutationClient = Pick<PrismaClient, "skill" | "$transaction">;

export async function getPublicSkillFlow(client: SkillClient = getDb()) {
  try {
    const rows = await client.skill.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, description: true, icon: true, sortOrder: true, isVisible: true },
    });
    return { status: "ready" as const, skills: normalizeSkillFlow(rows) };
  } catch {
    return { status: "error" as const, skills: [] };
  }
}

export async function getAdminSkills(client: SkillClient = getDb()) {
  return client.skill.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, description: true, icon: true, proficiency: true, featured: true, sortOrder: true, isVisible: true },
  });
}

export async function getVisibleSkillCount(client: SkillClient = getDb()) {
  return client.skill.count({ where: { isVisible: true } });
}

export async function addMissingFlowSkills(client: SkillClient = getDb()) {
  const rows = await client.skill.findMany({ select: { name: true } });
  const missing = getMissingSkillDefinitions(rows.map((row) => row.name));
  if (!missing.length) return 0;
  const result = await client.skill.createMany({
    data: missing.map((skill, sortOrder) => ({
      name: skill.name,
      description: skill.description,
      icon: skill.icon,
      proficiency: null,
      featured: false,
      sortOrder: rows.length + sortOrder,
      isVisible: true,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

export async function updateAdminSkills(
  skills: Array<{ id: string; description: string | null; icon: string | null; proficiency: number | null; featured: boolean; sortOrder: number; isVisible: boolean }>,
  client: SkillMutationClient = getDb(),
) {
  if (!skills.length) return;
  await client.$transaction(skills.map((skill) => client.skill.update({
    where: { id: skill.id },
    data: {
      description: skill.description,
      icon: skill.icon,
      proficiency: skill.proficiency,
      featured: skill.featured,
      sortOrder: skill.sortOrder,
      isVisible: skill.isVisible,
    },
  })));
}

export async function deleteAdminSkill(id: string, client: Pick<PrismaClient, "skill"> = getDb()) {
  const result = await client.skill.deleteMany({ where: { id } });
  return result.count > 0;
}
