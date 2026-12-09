import "server-only";

import { MediaProvider, PublishStatus, Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";

const pageSize = 12;
const statuses = new Set<string>(Object.values(PublishStatus));

export type ProjectListQuery = {
  query?: string;
  status?: PublishStatus;
  featured?: boolean;
  page?: number;
};

function safeExternalImageUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function mediaUrl(media: { id: string; provider: MediaProvider; secureUrl: string }, audience: "admin" | "public") {
  if (media.provider === MediaProvider.NEON) {
    return audience === "admin" ? `/api/admin/projects/media/${encodeURIComponent(media.id)}` : `/api/projects/media/${encodeURIComponent(media.id)}`;
  }
  return safeExternalImageUrl(media.secureUrl);
}

export async function getPublishedProjects() {
  try {
    const projects = await getDb().project.findMany({
      where: { status: PublishStatus.PUBLISHED },
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        fullDescription: true,
        liveUrl: true,
        repositoryUrl: true,
        tags: true,
        featured: true,
        sortOrder: true,
        coverMedia: { select: { id: true, provider: true, secureUrl: true } },
      },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { publishedAt: "desc" }, { id: "asc" }],
    });

    return projects.map(({ coverMedia, ...project }) => ({
      ...project,
      imageUrl: coverMedia ? mediaUrl(coverMedia, "public") : null,
    }));
  } catch {
    console.error("Published project data could not be loaded.");
    return [];
  }
}

export async function listAdminProjects(input: ProjectListQuery = {}) {
  const page = Math.max(1, Math.min(100_000, Math.floor(input.page ?? 1)));
  const where: Prisma.ProjectWhereInput = {
    ...(input.query ? { title: { contains: input.query, mode: "insensitive" } } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.featured === undefined ? {} : { featured: input.featured }),
  };
  const db = getDb();
  const total = await db.project.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const projects = await db.project.findMany({
    where,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      featured: true,
      sortOrder: true,
      updatedAt: true,
      coverMedia: { select: { id: true, provider: true, secureUrl: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    skip: (safePage - 1) * pageSize,
    take: pageSize,
  });

  return {
    projects: projects.map(({ coverMedia, updatedAt, ...project }) => ({
      ...project,
      coverUrl: coverMedia ? mediaUrl(coverMedia, "admin") : null,
      updatedAt: updatedAt.toISOString(),
    })),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function getAdminProject(id: string) {
  if (!id || id.length > 100) return null;
  const project = await getDb().project.findUnique({
    where: { id },
    include: {
      coverMedia: { select: { id: true, provider: true, secureUrl: true, altText: true } },
      galleryImages: {
        select: {
          mediaId: true,
          altText: true,
          sortOrder: true,
          media: { select: { provider: true, secureUrl: true } },
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!project) return null;

  const { coverMedia, galleryImages, updatedAt, publishedAt, createdAt, ...fields } = project;
  return {
    ...fields,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    publishedAt: publishedAt?.toISOString() ?? null,
    cover: coverMedia ? {
      mediaId: coverMedia.id,
      url: mediaUrl(coverMedia, "admin") ?? "",
      altText: coverMedia.altText ?? project.title,
    } : null,
    galleryImages: galleryImages.map(({ mediaId, altText, media }) => ({
      mediaId,
      url: mediaUrl({ id: mediaId, ...media }, "admin") ?? "",
      altText: altText ?? project.title,
    })),
  };
}

export async function getProjectSummary() {
  const db = getDb();
  const [total, published] = await Promise.all([
    db.project.count(),
    db.project.count({ where: { status: PublishStatus.PUBLISHED } }),
  ]);
  return { total, published };
}

export function parseProjectStatus(value: string | null): PublishStatus | undefined {
  return value && statuses.has(value) ? value as PublishStatus : undefined;
}
