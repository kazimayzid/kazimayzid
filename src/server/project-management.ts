import "server-only";

import { MediaResourceType, PublishStatus } from "@/generated/prisma/client";
import { projectInputSchema, type ProjectInput } from "@/lib/projects/schema";
import { getDb } from "@/server/db";

export class ProjectMutationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function parseProjectInput(input: unknown, operation: "create" | "update") {
  const parsed = projectInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ProjectMutationError("Check the project fields and try again.", 400);
  }
  if (operation === "update" && !parsed.data.expectedUpdatedAt) {
    throw new ProjectMutationError("Reload this project before saving your changes.", 400);
  }
  if (operation === "create" && parsed.data.expectedUpdatedAt) {
    throw new ProjectMutationError("Invalid project data.", 400);
  }
  return parsed.data;
}

async function assertImageReferences(input: ProjectInput) {
  const ids = [...new Set([
    ...(input.coverMediaId ? [input.coverMediaId] : []),
    ...input.galleryImages.map((image) => image.mediaId),
  ])];
  if (ids.length === 0) return;
  const images = await getDb().media.findMany({
    where: { id: { in: ids }, resourceType: MediaResourceType.IMAGE },
    select: { id: true },
  });
  if (images.length !== ids.length) {
    throw new ProjectMutationError("One or more selected images are unavailable.", 400);
  }
}

function projectData(input: ProjectInput) {
  const publishedAt = input.status === PublishStatus.PUBLISHED ? new Date() : null;
  return {
    title: input.title,
    slug: input.slug,
    category: input.category,
    shortDescription: input.shortDescription,
    fullDescription: input.fullDescription,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    liveUrl: input.liveUrl,
    repositoryUrl: input.repositoryUrl,
    tags: input.tags,
    featured: input.featured,
    status: input.status,
    sortOrder: input.sortOrder,
    coverMediaId: input.coverMediaId,
    publishedAt,
  };
}

export async function createProject(input: ProjectInput) {
  await assertImageReferences(input);
  const data = projectData(input);
  const project = await getDb().project.create({
    data: {
      ...data,
      galleryImages: {
        create: input.galleryImages.map((image, sortOrder) => ({
          mediaId: image.mediaId,
          altText: image.altText,
          sortOrder,
        })),
      },
    },
    select: { id: true },
  });
  return project;
}

export async function updateProject(id: string, input: ProjectInput) {
  if (!id || id.length > 100) throw new ProjectMutationError("Project not found.", 404);
  await assertImageReferences(input);
  const db = getDb();
  const expectedUpdatedAt = new Date(input.expectedUpdatedAt!);
  if (!Number.isFinite(expectedUpdatedAt.getTime())) throw new ProjectMutationError("Reload this project before saving your changes.", 409);

  return db.$transaction(async (tx) => {
    const current = await tx.project.findUnique({
      where: { id },
      select: { id: true, status: true, publishedAt: true, updatedAt: true },
    });
    if (!current) throw new ProjectMutationError("Project not found.", 404);
    if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
      throw new ProjectMutationError("This project changed elsewhere. Reload it before saving.", 409);
    }

    const now = new Date();
    const updated = await tx.project.updateMany({
      where: { id, updatedAt: current.updatedAt },
      data: {
        ...projectData(input),
        publishedAt: input.status === PublishStatus.PUBLISHED
          ? current.status === PublishStatus.PUBLISHED ? current.publishedAt : now
          : null,
        updatedAt: now,
      },
    });
    if (updated.count !== 1) throw new ProjectMutationError("This project changed elsewhere. Reload it before saving.", 409);

    await tx.projectGalleryItem.deleteMany({ where: { projectId: id } });
    if (input.galleryImages.length) {
      await tx.projectGalleryItem.createMany({
        data: input.galleryImages.map((image, sortOrder) => ({
          projectId: id,
          mediaId: image.mediaId,
          altText: image.altText,
          sortOrder,
        })),
      });
    }
    return { id };
  });
}

export async function deleteProject(id: string, expectedUpdatedAt: unknown) {
  if (!id || id.length > 100 || typeof expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
    throw new ProjectMutationError("Project not found or outdated.", 404);
  }
  const result = await getDb().project.deleteMany({
    where: { id, updatedAt: new Date(expectedUpdatedAt) },
  });
  if (result.count !== 1) {
    const exists = await getDb().project.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new ProjectMutationError("Project not found.", 404);
    throw new ProjectMutationError("This project changed elsewhere. Reload before deleting.", 409);
  }
}

export async function setProjectStatus(id: string, status: PublishStatus, expectedUpdatedAt: unknown) {
  if (!id || id.length > 100 || typeof expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
    throw new ProjectMutationError("Reload this project before changing its status.", 400);
  }
  const db = getDb();
  const current = await db.project.findUnique({ where: { id }, select: { id: true, status: true, publishedAt: true, updatedAt: true } });
  if (!current) throw new ProjectMutationError("Project not found.", 404);
  if (current.updatedAt.getTime() !== new Date(expectedUpdatedAt).getTime()) {
    throw new ProjectMutationError("This project changed elsewhere. Reload before changing its status.", 409);
  }
  const result = await db.project.updateMany({
    where: { id, updatedAt: current.updatedAt },
    data: {
      status,
      publishedAt: status === PublishStatus.PUBLISHED
        ? current.status === PublishStatus.PUBLISHED ? current.publishedAt : new Date()
        : null,
      updatedAt: new Date(),
    },
  });
  if (result.count !== 1) throw new ProjectMutationError("This project changed elsewhere. Reload before changing its status.", 409);
}

export async function reorderProject(id: string, direction: "up" | "down") {
  if (!id || id.length > 100) throw new ProjectMutationError("Project not found.", 404);
  const db = getDb();
  await db.$transaction(async (tx) => {
    const projects = await tx.project.findMany({
      select: { id: true, sortOrder: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const index = projects.findIndex((project) => project.id === id);
    if (index < 0) throw new ProjectMutationError("Project not found.", 404);
    const otherIndex = direction === "up" ? index - 1 : index + 1;
    if (otherIndex < 0 || otherIndex >= projects.length) return;

    const current = projects[index];
    const neighbor = projects[otherIndex];
    const duplicatedOrder = projects.some((project, itemIndex) =>
      itemIndex > 0 && project.sortOrder === projects[itemIndex - 1].sortOrder,
    );
    if (duplicatedOrder) {
      [projects[index], projects[otherIndex]] = [neighbor, current];
      for (const [itemIndex, project] of projects.entries()) {
        await tx.project.update({ where: { id: project.id }, data: { sortOrder: itemIndex * 10, updatedAt: new Date() } });
      }
      return;
    }

    await Promise.all([
      tx.project.update({ where: { id: current.id }, data: { sortOrder: neighbor.sortOrder, updatedAt: new Date() } }),
      tx.project.update({ where: { id: neighbor.id }, data: { sortOrder: current.sortOrder, updatedAt: new Date() } }),
    ]);
  });
}
