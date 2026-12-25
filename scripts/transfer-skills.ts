import { readFile } from "node:fs/promises";
import dotenv from "dotenv";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

type TargetName = "development" | "production";
type Target = { name: TargetName; url: string; host: string; database: string };

const expectedHosts: Record<TargetName, string> = {
  development: "ep-shy-mode-bi734i4g",
  production: "ep-small-meadow-bivfrtys",
};

const skillSelect = {
  id: true,
  name: true,
  description: true,
  icon: true,
  iconMediaId: true,
  proficiency: true,
  featured: true,
  sortOrder: true,
  isVisible: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SkillSelect;

type SkillRecord = Prisma.SkillGetPayload<{ select: typeof skillSelect }>;
type Difference = { id: string; name: string; differingFields: string[] };
type Plan = {
  INSERT: SkillRecord[];
  IDENTICAL: Array<{ id: string; name: string }>;
  CONFLICTS: Difference[];
  MISSING_DEPENDENCIES: Array<{ id: string; name: string; mediaId: string; reason: string }>;
  DUPLICATES: Array<{ database: TargetName; field: "id" | "name"; value: string; ids: string[] }>;
  PRODUCTION_ONLY: Array<{ id: string; name: string }>;
};

let activeStage = "startup";

const comparedFields = [
  "name", "description", "icon", "iconMediaId", "proficiency", "featured", "sortOrder", "isVisible", "createdAt", "updatedAt",
] as const;

function normalizeHost(hostname: string) {
  return hostname.split(".")[0].replace(/-pooler$/, "");
}

function readTarget(name: TargetName, env: Record<string, string | undefined>): Target {
  const url = env.DIRECT_URL || env.DATABASE_URL;
  if (!url) throw new Error(`${name} connection URL is missing.`);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`${name} connection URL is invalid.`);
  }
  const host = normalizeHost(parsed.hostname);
  const database = decodeURIComponent(parsed.pathname.split("/")[1] || "");
  if (host !== expectedHosts[name] || database !== "neondb") {
    throw new Error(`${name} connection target failed its endpoint/database safety check.`);
  }
  if (env.NEON_BRANCH !== name || !env.NEON_BRANCH_ID?.trim()) {
    throw new Error(`${name} branch label or branch ID is missing or mismatched.`);
  }
  return { name, url, host, database };
}

function canonical(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function duplicateGroups(rows: SkillRecord[], database: TargetName, field: "id" | "name") {
  const grouped = new Map<string, string[]>();
  for (const row of rows) grouped.set(row[field], [...(grouped.get(row[field]) ?? []), row.id]);
  return [...grouped.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([value, ids]) => ({ database, field, value, ids: ids.sort() }));
}

function planSkills(
  source: SkillRecord[],
  destination: SkillRecord[],
  sourceMediaIds: Set<string>,
  destinationMediaIds: Set<string>,
): Plan {
  const plan: Plan = {
    INSERT: [], IDENTICAL: [], CONFLICTS: [], MISSING_DEPENDENCIES: [], DUPLICATES: [], PRODUCTION_ONLY: [],
  };
  plan.DUPLICATES.push(...duplicateGroups(source, "development", "id"), ...duplicateGroups(source, "development", "name"));
  plan.DUPLICATES.push(...duplicateGroups(destination, "production", "id"), ...duplicateGroups(destination, "production", "name"));

  const sourceById = new Map(source.map((row) => [row.id, row]));
  const destinationById = new Map(destination.map((row) => [row.id, row]));
  const destinationByName = new Map(destination.map((row) => [row.name, row]));
  const duplicateSourceIds = new Set(plan.DUPLICATES.filter((item) => item.database === "development" && item.field === "id").map((item) => item.value));
  const duplicateSourceNames = new Set(plan.DUPLICATES.filter((item) => item.database === "development" && item.field === "name").map((item) => item.value));
  const duplicateDestinationIds = new Set(plan.DUPLICATES.filter((item) => item.database === "production" && item.field === "id").map((item) => item.value));
  const duplicateDestinationNames = new Set(plan.DUPLICATES.filter((item) => item.database === "production" && item.field === "name").map((item) => item.value));

  for (const row of source) {
    if (duplicateSourceIds.has(row.id) || duplicateSourceNames.has(row.name) || duplicateDestinationIds.has(row.id) || duplicateDestinationNames.has(row.name)) continue;
    const matchingId = destinationById.get(row.id);
    const matchingName = destinationByName.get(row.name);
    if (matchingId || matchingName) {
      const existing = matchingId ?? matchingName;
      if (!existing) continue;
      if (existing.id === row.id && existing.name === row.name) {
        const differingFields = comparedFields.filter((field) => canonical(row[field]) !== canonical(existing[field]));
        if (!differingFields.length) plan.IDENTICAL.push({ id: row.id, name: row.name });
        else plan.CONFLICTS.push({ id: row.id, name: row.name, differingFields });
      } else {
        plan.CONFLICTS.push({ id: row.id, name: row.name, differingFields: [
          ...(matchingId ? [`id maps to Production name "${matchingId.name}"`] : []),
          ...(matchingName ? [`name maps to Production ID "${matchingName.id}"`] : []),
        ] });
      }
      continue;
    }
    if (row.iconMediaId && (!sourceMediaIds.has(row.iconMediaId) || !destinationMediaIds.has(row.iconMediaId))) {
      plan.MISSING_DEPENDENCIES.push({
        id: row.id,
        name: row.name,
        mediaId: row.iconMediaId,
        reason: !sourceMediaIds.has(row.iconMediaId) ? "referenced Media row is missing in Development" : "referenced Media row is missing in Production",
      });
      continue;
    }
    plan.INSERT.push(row);
  }

  for (const row of destination) {
    if (!sourceById.has(row.id)) plan.PRODUCTION_ONLY.push({ id: row.id, name: row.name });
  }
  return plan;
}

function planSignature(plan: Plan) {
  return canonical({
    INSERT: plan.INSERT.map((row) => row.id).sort(),
    IDENTICAL: plan.IDENTICAL.map((row) => row.id).sort(),
    CONFLICTS: plan.CONFLICTS,
    MISSING_DEPENDENCIES: plan.MISSING_DEPENDENCIES,
    DUPLICATES: plan.DUPLICATES,
    PRODUCTION_ONLY: plan.PRODUCTION_ONLY.map((row) => row.id).sort(),
  });
}

function reportRows(rows: SkillRecord[], database: TargetName) {
  return {
    total: rows.length,
    visible: rows.filter((row) => row.isVisible).length,
    hidden: rows.filter((row) => !row.isVisible).length,
    duplicateIds: duplicateGroups(rows, database, "id").map(({ value, ids }) => ({ id: value, ids })),
    duplicateNames: duplicateGroups(rows, database, "name").map(({ value, ids }) => ({ name: value, ids })),
    iconMediaReferences: rows.filter((row) => row.iconMediaId).map((row) => ({ id: row.id, name: row.name, mediaId: row.iconMediaId })),
  };
}

function safeError(error: unknown) {
  const value = error !== null && typeof error === "object" ? error as Record<string, unknown> : undefined;
  const constructorName = (() => {
    try { return (error as { constructor?: { name?: string } } | null)?.constructor?.name; } catch { return undefined; }
  })();
  const code = value?.code;
  return {
    constructorName: typeof constructorName === "string" ? constructorName : typeof error,
    name: typeof value?.name === "string" ? value.name : undefined,
    ...(typeof code === "string" && /^[A-Z0-9_-]{1,32}$/.test(code) ? { code } : {}),
  };
}

async function main() {
  activeStage = "argument-validation";
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply") || args.filter((arg) => arg === "--apply").length > 1) {
    throw new Error("The only supported flag is --apply.");
  }
  const apply = args.includes("--apply");

  activeStage = "read-environment-files";
  const [developmentFile, productionFile] = await Promise.all([
    readFile(".env", "utf8"),
    readFile(".env.production.local", "utf8"),
  ]);
  activeStage = "validate-branch-targets";
  const targets = [
    readTarget("development", dotenv.parse(developmentFile)),
    readTarget("production", dotenv.parse(productionFile)),
  ];

  const clients: PrismaClient[] = [];
  try {
    activeStage = "initialize-development-client";
    clients.push(new PrismaClient({ adapter: new PrismaNeon({ connectionString: targets[0].url }) }));
    activeStage = "initialize-production-client";
    clients.push(new PrismaClient({ adapter: new PrismaNeon({ connectionString: targets[1].url }) }));

    activeStage = "read-development-skills";
    const source = await clients[0].skill.findMany({ select: skillSelect, orderBy: [{ id: "asc" }] });
    activeStage = "read-production-skills";
    const destination = await clients[1].skill.findMany({ select: skillSelect, orderBy: [{ id: "asc" }] });
    activeStage = "read-media-dependencies";
    const [sourceMedia, destinationMedia] = await Promise.all([
      clients[0].media.findMany({ select: { id: true } }),
      clients[1].media.findMany({ select: { id: true } }),
    ]);
    activeStage = "compare-records";
    const sourceMediaIds = new Set(sourceMedia.map((row) => row.id));
    const destinationMediaIds = new Set(destinationMedia.map((row) => row.id));
    const plan = planSkills(source, destination, sourceMediaIds, destinationMediaIds);
    const summary = (value: Plan) => ({
      INSERT: value.INSERT.map(({ id, name, iconMediaId }) => ({ id, name, iconMediaId })),
      IDENTICAL: value.IDENTICAL,
      CONFLICTS: value.CONFLICTS,
      MISSING_DEPENDENCIES: value.MISSING_DEPENDENCIES,
      DUPLICATES: value.DUPLICATES,
      PRODUCTION_ONLY: value.PRODUCTION_ONLY,
      SKIPPED: value.CONFLICTS.length + value.MISSING_DEPENDENCIES.length + value.DUPLICATES.filter((item) => item.database === "development").length,
    });
    console.log(JSON.stringify({
      mode: apply ? "APPLY REQUESTED (missing records only)" : "DRY RUN (read-only; no database writes)",
      targets: targets.map(({ name, host, database }) => ({ name, host, database })),
      development: reportRows(source, "development"),
      production: reportRows(destination, "production"),
      comparison: summary(plan),
    }, null, 2));

    if (!apply || !plan.INSERT.length) return;
    activeStage = "apply-production-transaction";
    let inserted = 0;
    await clients[1].$transaction(async (tx) => {
      const currentDestination = await tx.skill.findMany({ select: skillSelect, orderBy: [{ id: "asc" }] });
      const currentMedia = await tx.media.findMany({ select: { id: true } });
      const currentPlan = planSkills(source, currentDestination, sourceMediaIds, new Set(currentMedia.map((row) => row.id)));
      if (planSignature(currentPlan) !== planSignature(plan)) {
        throw new Error("Production Skill or Media state changed after comparison; no records were inserted. Run the dry-run again.");
      }
      const result = await tx.skill.createMany({
        data: currentPlan.INSERT.map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          icon: row.icon,
          iconMediaId: row.iconMediaId,
          proficiency: row.proficiency,
          featured: row.featured,
          sortOrder: row.sortOrder,
          isVisible: row.isVisible,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        })),
      });
      inserted = result.count;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    console.log(JSON.stringify({ event: "skills_transfer_apply_complete", inserted, skipped: plan.CONFLICTS.length + plan.MISSING_DEPENDENCIES.length + plan.DUPLICATES.length }));
  } finally {
    await Promise.all(clients.map((client) => client.$disconnect().catch(() => {})));
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ event: "skills_transfer_failed", stage: activeStage, ...safeError(error) }));
  process.exitCode = 1;
});
