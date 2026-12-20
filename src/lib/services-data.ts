import type { Prisma } from "@/generated/prisma/client";
import type { Service, ServiceProject } from "@/types/service";

export type ServiceRecord = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  fullDescription: string | null;
  icon: string | null;
  features: Prisma.JsonValue | null;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  sortOrder: number;
};

type JsonObject = Record<string, Prisma.JsonValue>;

function isObject(value: Prisma.JsonValue | undefined): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: Prisma.JsonValue | undefined): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function textList(value: Prisma.JsonValue | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => typeof item === "string" && item.trim() ? [item.trim()] : []);
}

export function safeServiceExternalUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function projectList(value: Prisma.JsonValue | undefined): ServiceProject[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((candidate) => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return [];
    const name = text(candidate.name);
    if (!name) return [];
    const liveUrl = safeServiceExternalUrl(text(candidate.liveUrl));
    const repoUrl = safeServiceExternalUrl(text(candidate.repoUrl));
    const note = text(candidate.note);
    return [{ name, ...(liveUrl ? { liveUrl } : {}), ...(repoUrl ? { repoUrl } : {}), ...(note ? { note } : {}) }];
  });
}

function legacyDeliverables(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [item.trim()];
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const title = text(item.title);
      const description = text(item.description);
      if (title && description) return [`${title}: ${description}`];
      if (title) return [title];
      if (description) return [description];
    }
    return [];
  });
}

export function mapServiceRecord(record: ServiceRecord): Service {
  const detail = isObject(record.features) ? record.features : undefined;
  const oldDeliverables = record.features === null || isObject(record.features) ? [] : legacyDeliverables(record.features);
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    summary: record.shortDescription?.trim() ?? "",
    icon: record.icon?.trim() ?? "",
    tier: record.featured ? "core" : "supporting",
    featured: record.featured,
    visible: record.status === "PUBLISHED",
    order: record.sortOrder,
    detail: {
      offer: record.fullDescription?.trim() ?? "",
      problems: textList(detail?.problems),
      deliverables: detail ? textList(detail.deliverables) : oldDeliverables,
      projects: projectList(detail?.projects),
      technologies: textList(detail?.technologies),
    },
  };
}
