import "server-only";

import { readFile } from "node:fs/promises";
import dotenv from "dotenv";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

type TargetName = "development" | "production";

type Target = {
  name: TargetName;
  url: string;
  host: string;
  database: string;
};

const expectedHosts: Record<TargetName, string> = {
  development: "ep-shy-mode-bi734i4g",
  production: "ep-small-meadow-bivfrtys",
};

const serviceSelect = {
  id: true,
  title: true,
  slug: true,
  shortDescription: true,
  fullDescription: true,
  icon: true,
  coverMediaId: true,
  features: true,
  startingPrice: true,
  priceLabel: true,
  featured: true,
  status: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ServiceSelect;

type ServiceRecord = Prisma.ServiceGetPayload<{ select: typeof serviceSelect }>;

type Plan = {
  CREATE: ServiceRecord[];
  UPDATE: Array<{ source: ServiceRecord; destination: ServiceRecord; differingFields: string[] }>;
  UNCHANGED: ServiceRecord[];
  PRODUCTION_ONLY: ServiceRecord[];
  primaryKeyConflicts: Array<{ sourceId: string; sourceSlug: string; destinationSlug: string }>;
  mediaBlocked: string[];
};

let activeStage = "startup";

const compareFields = [
  "title", "shortDescription", "fullDescription", "icon", "coverMediaId", "features",
  "startingPrice", "priceLabel", "featured", "status", "sortOrder", "createdAt", "updatedAt",
] as const;

function normalizeHost(hostname: string) {
  return hostname.split(".")[0].replace(/-pooler$/, "");
}

function readTarget(name: TargetName, env: Record<string, string | undefined>): Target {
  const url = name === "development"
    ? env.DIRECT_URL || env.DATABASE_URL
    : env.DIRECT_URL || env.DATABASE_URL;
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
  if (env.NEON_BRANCH !== name || !env.NEON_BRANCH_ID) {
    throw new Error(`${name} branch label or branch ID is missing or mismatched.`);
  }
  return { name, url, host, database };
}

function canonical(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value instanceof Prisma.Decimal) return JSON.stringify(value.toString());
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function differingFields(source: ServiceRecord, destination: ServiceRecord) {
  return compareFields.filter((key) => canonical(source[key]) !== canonical(destination[key]));
}

function planRecords(source: ServiceRecord[], destination: ServiceRecord[], destinationMediaIds: Set<string>): Plan {
  const sourceBySlug = new Map<string, ServiceRecord>();
  const destinationBySlug = new Map<string, ServiceRecord>();
  const destinationById = new Map(destination.map((row) => [row.id, row]));
  const plan: Plan = { CREATE: [], UPDATE: [], UNCHANGED: [], PRODUCTION_ONLY: [], primaryKeyConflicts: [], mediaBlocked: [] };

  for (const row of source) {
    if (sourceBySlug.has(row.slug)) throw new Error(`Development contains a duplicate slug: ${row.slug}`);
    sourceBySlug.set(row.slug, row);
  }
  for (const row of destination) {
    if (destinationBySlug.has(row.slug)) throw new Error(`Production contains a duplicate slug: ${row.slug}`);
    destinationBySlug.set(row.slug, row);
  }

  for (const row of source) {
    const matchingSlug = destinationBySlug.get(row.slug);
    const matchingId = destinationById.get(row.id);
    if (matchingId && matchingId.slug !== row.slug) {
      plan.primaryKeyConflicts.push({ sourceId: row.id, sourceSlug: row.slug, destinationSlug: matchingId.slug });
      continue;
    }
    if (row.coverMediaId) {
      const targetMediaExists = destinationMediaIds.has(row.coverMediaId);
      plan.mediaBlocked.push(`${row.slug}: linked media record ${targetMediaExists ? "exists" : "is missing"}; stored asset availability still requires a storage preflight`);
      continue;
    }
    if (!matchingSlug) {
      plan.CREATE.push(row);
      continue;
    }
    const fields = differingFields(row, matchingSlug);
    if (fields.length) plan.UPDATE.push({ source: row, destination: matchingSlug, differingFields: fields });
    else plan.UNCHANGED.push(row);
  }

  for (const row of destination) {
    if (!sourceBySlug.has(row.slug)) plan.PRODUCTION_ONLY.push(row);
  }
  return plan;
}

function featureShape(value: Prisma.JsonValue | null) {
  if (value === null) return "null";
  if (Array.isArray(value)) return `legacy array (${value.length} items)`;
  if (typeof value !== "object") return `scalar ${typeof value}`;
  const fields = Object.entries(value).map(([key, item]) => {
    const shape = Array.isArray(item) ? `array(${item.length})` : item === null ? "null" : typeof item;
    return `${key}:${shape}`;
  });
  return `object { ${fields.sort().join(", ")} }`;
}

function reportRows(rows: ServiceRecord[]) {
  const statuses: Record<string, number> = {};
  const features: Record<string, number> = {};
  for (const row of rows) {
    statuses[row.status] = (statuses[row.status] || 0) + 1;
    const shape = featureShape(row.features);
    features[shape] = (features[shape] || 0) + 1;
  }
  return {
    total: rows.length,
    published: statuses.PUBLISHED || 0,
    draft: statuses.DRAFT || 0,
    archivedOrOther: Object.entries(statuses).filter(([key]) => key !== "PUBLISHED" && key !== "DRAFT").reduce((sum, [, count]) => sum + count, 0),
    statuses,
    duplicateOrInvalidSlugs: rows.filter((row) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)).map((row) => row.slug),
    missingRequiredValues: rows.filter((row) => !row.title.trim() || !row.slug.trim()).map((row) => row.slug || row.id),
    featureShapes: features,
    coverMedia: rows.filter((row) => row.coverMediaId !== null).map((row) => ({ slug: row.slug, mediaId: row.coverMediaId })),
  };
}

async function main() {
  activeStage = "argument-validation";
  const args = new Set(process.argv.slice(2));
  const apply = args.has("--apply");
  const allowUpdates = args.has("--allow-updates");
  if ([...args].some((arg) => !["--apply", "--allow-updates"].includes(arg))) {
    throw new Error("Supported flags are --apply and --allow-updates.");
  }
  if (allowUpdates && !apply) throw new Error("--allow-updates requires --apply.");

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
  activeStage = "initialize-prisma-clients";
  const clients: PrismaClient[] = [];
  try {
    activeStage = "initialize-development-client";
    clients.push(new PrismaClient({ adapter: new PrismaNeon({ connectionString: targets[0].url }) }));
    activeStage = "initialize-production-client";
    clients.push(new PrismaClient({ adapter: new PrismaNeon({ connectionString: targets[1].url }) }));
    activeStage = "read-development-services";
    const source = await clients[0].service.findMany({ select: serviceSelect, orderBy: [{ slug: "asc" }] });
    activeStage = "read-production-services";
    const destination = await clients[1].service.findMany({ select: serviceSelect, orderBy: [{ slug: "asc" }] });
    activeStage = "read-production-media-ids";
    const destinationMedia = await clients[1].media.findMany({ select: { id: true } });
    activeStage = "compare-records";
    const plan = planRecords(source, destination, new Set(destinationMedia.map((media) => media.id)));
    const output = {
      mode: apply ? "APPLY REQUESTED" : "DRY RUN (no Production writes)",
      targets: targets.map(({ name, host, database }) => ({ name, host, database })),
      development: reportRows(source),
      production: reportRows(destination),
      comparison: {
        CREATE: plan.CREATE.map((row) => ({ slug: row.slug, id: row.id })),
        UPDATE: plan.UPDATE.map(({ source: row, differingFields: fields }) => ({ slug: row.slug, differingFields: fields })),
        UNCHANGED: plan.UNCHANGED.map((row) => row.slug),
        PRODUCTION_ONLY: plan.PRODUCTION_ONLY.map((row) => row.slug),
        primaryKeyConflicts: plan.primaryKeyConflicts,
        mediaBlocked: plan.mediaBlocked,
      },
    };
    console.log(JSON.stringify(output, null, 2));

    if (!apply) return;
    if (plan.primaryKeyConflicts.length || plan.mediaBlocked.length) {
      throw new Error("Import stopped: primary-key or media dependency conflicts require manual resolution.");
    }
    if (plan.UPDATE.length && !allowUpdates) {
      throw new Error("Import stopped: updates require explicit --allow-updates after reviewing differing fields.");
    }

    activeStage = "apply-transaction";
    await clients[1].$transaction(async (tx) => {
      const current = await tx.service.findMany({ select: serviceSelect, orderBy: [{ slug: "asc" }] });
      const currentMedia = await tx.media.findMany({ select: { id: true } });
      const currentPlan = planRecords(source, current, new Set(currentMedia.map((media) => media.id)));
      if (canonical(currentPlan.CREATE.map((row) => row.slug)) !== canonical(plan.CREATE.map((row) => row.slug)) ||
          canonical(currentPlan.UPDATE.map(({ source: row, differingFields: fields }) => [row.slug, fields])) !== canonical(plan.UPDATE.map(({ source: row, differingFields: fields }) => [row.slug, fields])) ||
          currentPlan.primaryKeyConflicts.length || currentPlan.mediaBlocked.length) {
        throw new Error("Import stopped: Production changed after comparison. Run the dry run again.");
      }
      for (const row of currentPlan.CREATE) {
        await tx.service.create({ data: {
          id: row.id,
          title: row.title,
          slug: row.slug,
          shortDescription: row.shortDescription,
          fullDescription: row.fullDescription,
          icon: row.icon,
          coverMediaId: row.coverMediaId,
          features: row.features === null ? Prisma.DbNull : row.features,
          startingPrice: row.startingPrice,
          priceLabel: row.priceLabel,
          featured: row.featured,
          status: row.status,
          sortOrder: row.sortOrder,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        } });
      }
      for (const change of currentPlan.UPDATE) {
        const row = change.source;
        await tx.service.update({ where: { slug: row.slug }, data: {
          title: row.title,
          shortDescription: row.shortDescription,
          fullDescription: row.fullDescription,
          icon: row.icon,
          coverMediaId: row.coverMediaId,
          features: row.features === null ? Prisma.DbNull : row.features,
          startingPrice: row.startingPrice,
          priceLabel: row.priceLabel,
          featured: row.featured,
          status: row.status,
          sortOrder: row.sortOrder,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        } });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    console.log("Production Service transfer committed.");
  } finally {
    await Promise.all(clients.map((client) => client.$disconnect().catch(() => {})));
  }
}

function safeErrorDetails(error: unknown, depth = 0, visited = new Set<unknown>()): Record<string, unknown> {
  if (depth > 2 || error === null || (typeof error !== "object" && typeof error !== "function") || visited.has(error)) {
    return { valueType: error === null ? "null" : typeof error };
  }
  visited.add(error);
  const value = error as Record<string, unknown>;
  const redact = (text: string) => text
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[redacted database URL]")
    .replace(/((?:DATABASE_URL|DIRECT_URL|connectionString)\s*[=:]\s*)[^\s,;]+/gi, "$1[redacted]")
    .replace(/(https?:\/\/[^\s"'`?#]+)[?#][^\s"'`]*/gi, "$1[redacted query]");
  const read = (key: string): unknown => {
    try { return value[key]; } catch { return undefined; }
  };
  const ctorName = (() => {
    try { return (error as { constructor?: { name?: string } }).constructor?.name; } catch { return undefined; }
  })();
  const message = read("message");
  const stack = read("stack");
  const code = read("code");
  const meta = read("meta");
  const cause = read("cause");
  const result: Record<string, unknown> = {
    constructorName: typeof ctorName === "string" ? ctorName : undefined,
    name: typeof read("name") === "string" ? read("name") : undefined,
    message: typeof message === "string" ? redact(message) : undefined,
    ...(typeof code === "string" && /^[A-Z0-9_-]{1,32}$/.test(code) ? { code } : {}),
    ...(meta && typeof meta === "object" ? { safeMetadata: Object.keys(meta).filter((key) => /^[A-Za-z0-9_]{1,40}$/.test(key)).sort() } : {}),
    ...(typeof stack === "string" ? { stack: redact(stack.split("\n").slice(0, 6).join("\n")) } : {}),
  };
  if (cause !== undefined) result.cause = safeErrorDetails(cause, depth + 1, visited);
  return result;
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ event: "services_transfer_failed", stage: activeStage, ...safeErrorDetails(error) }));
  process.exitCode = 1;
});
