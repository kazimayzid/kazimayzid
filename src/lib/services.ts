import "server-only";

import { PublishStatus, type Prisma } from "@/generated/prisma/client";
import { mapServiceRecord, type ServiceRecord } from "@/lib/services-data";
import type { AdminService, Service } from "@/types/service";
import { getDb } from "@/server/db";

const publicServiceSelect = {
  id: true,
  title: true,
  slug: true,
  shortDescription: true,
  fullDescription: true,
  icon: true,
  features: true,
  featured: true,
  status: true,
  sortOrder: true,
} satisfies Prisma.ServiceSelect;

const adminServiceSelect = {
  ...publicServiceSelect,
  updatedAt: true,
} satisfies Prisma.ServiceSelect;

function sortOrder() {
  return [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }] satisfies Prisma.ServiceOrderByWithRelationInput[];
}

export async function getServices(): Promise<Service[]> {
  const records = await getDb().service.findMany({
    where: { status: PublishStatus.PUBLISHED },
    select: publicServiceSelect,
    orderBy: sortOrder(),
  });
  return records.map((record) => mapServiceRecord(record as ServiceRecord));
}

export async function listAdminServices(): Promise<AdminService[]> {
  const records = await getDb().service.findMany({ select: adminServiceSelect, orderBy: sortOrder() });
  return records.map((record) => ({
    ...mapServiceRecord(record as ServiceRecord),
    status: record.status,
    updatedAt: record.updatedAt.toISOString(),
  }));
}

export async function getAdminService(id: string): Promise<AdminService | null> {
  if (!id || id.length > 100) return null;
  const record = await getDb().service.findUnique({ where: { id }, select: adminServiceSelect });
  return record ? {
    ...mapServiceRecord(record as ServiceRecord),
    status: record.status,
    updatedAt: record.updatedAt.toISOString(),
  } : null;
}

export async function getPublishedServiceCount(): Promise<number> {
  return getDb().service.count({ where: { status: PublishStatus.PUBLISHED } });
}
