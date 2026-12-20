import "server-only";

import { Prisma, PublishStatus } from "@/generated/prisma/client";
import { serviceInputSchema, type ServiceInput } from "@/lib/service-schema";
import { getDb } from "@/server/db";

export class ServiceMutationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function parseServiceInput(input: unknown, operation: "create" | "update") {
  const parsed = serviceInputSchema.safeParse(input);
  if (!parsed.success) throw new ServiceMutationError("Check the service fields and try again.", 400);
  if (operation === "update" && !parsed.data.expectedUpdatedAt) {
    throw new ServiceMutationError("Reload this service before saving your changes.", 400);
  }
  if (operation === "create" && parsed.data.expectedUpdatedAt) {
    throw new ServiceMutationError("Invalid service data.", 400);
  }
  return parsed.data;
}

export function mergeServiceFeatures(input: ServiceInput, current: Prisma.JsonValue | null = null): Prisma.InputJsonValue {
  const retained = current && typeof current === "object" && !Array.isArray(current)
    ? current as Record<string, Prisma.JsonValue>
    : current === null ? {} : { legacyFeatures: current };
  return {
    ...retained,
    schemaVersion: 1,
    problems: input.detail.problems,
    deliverables: input.detail.deliverables,
    projects: input.detail.projects,
    technologies: input.detail.technologies,
  } as Prisma.InputJsonObject;
}

function serviceData(input: ServiceInput, currentFeatures?: Prisma.JsonValue | null) {
  return {
    title: input.title,
    slug: input.slug,
    shortDescription: input.summary || null,
    fullDescription: input.detail.offer || null,
    icon: input.icon || null,
    featured: input.tier === "core",
    status: input.status as PublishStatus,
    sortOrder: input.order,
    features: mergeServiceFeatures(input, currentFeatures),
  };
}

export async function createService(input: ServiceInput) {
  const service = await getDb().service.create({ data: serviceData(input), select: { id: true } });
  return service;
}

export async function updateService(id: string, input: ServiceInput) {
  if (!id || id.length > 100) throw new ServiceMutationError("Service not found.", 404);
  const db = getDb();
  const expectedUpdatedAt = new Date(input.expectedUpdatedAt!);
  if (!Number.isFinite(expectedUpdatedAt.getTime())) throw new ServiceMutationError("Reload this service before saving your changes.", 409);

  return db.$transaction(async (tx) => {
    const current = await tx.service.findUnique({ where: { id }, select: { id: true, updatedAt: true, features: true } });
    if (!current) throw new ServiceMutationError("Service not found.", 404);
    if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
      throw new ServiceMutationError("This service changed elsewhere. Reload it before saving.", 409);
    }
    const updated = await tx.service.updateMany({
      where: { id, updatedAt: current.updatedAt },
      data: { ...serviceData(input, current.features), updatedAt: new Date() },
    });
    if (updated.count !== 1) throw new ServiceMutationError("This service changed elsewhere. Reload it before saving.", 409);
    return { id };
  });
}

export async function deleteService(id: string, expectedUpdatedAt: unknown) {
  if (!id || id.length > 100 || typeof expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
    throw new ServiceMutationError("Service not found or outdated.", 404);
  }
  const result = await getDb().service.deleteMany({ where: { id, updatedAt: new Date(expectedUpdatedAt) } });
  if (result.count === 1) return;
  const exists = await getDb().service.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw new ServiceMutationError("Service not found.", 404);
  throw new ServiceMutationError("This service changed elsewhere. Reload before deleting.", 409);
}
