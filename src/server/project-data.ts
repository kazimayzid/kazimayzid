import "server-only";

import { MediaProvider, PublishStatus, Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import type { Project, ProjectNavigation, ProjectNavigationItem, PublishedProjectDetail, PublishedProjectsResult } from "@/lib/projects/types";

const pageSize = 12;
const statuses = new Set<string>(Object.values(PublishStatus));
const publishedProjectOrder = [
  { featured: "desc" },
  { sortOrder: "asc" },
  { publishedAt: "desc" },
  { id: "asc" },
] satisfies Prisma.ProjectOrderByWithRelationInput[];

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

export async function getPublishedProjectsResult(): Promise<PublishedProjectsResult> {
  try {
    const projects = await getDb().project.findMany({
      where: { status: PublishStatus.PUBLISHED },
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        shortDescription: true,
        fullDescription: true,
        liveUrl: true,
        repositoryUrl: true,
        tags: true,
        featured: true,
        sortOrder: true,
        createdAt: true,
        coverMedia: { select: { id: true, provider: true, secureUrl: true, altText: true } },
      },
      orderBy: publishedProjectOrder,
    });

    const result: Project[] = projects.map((project) => {
      const imageUrl = project.coverMedia ? mediaUrl(project.coverMedia, "public") : null;
      return {
        id: project.id,
        slug: project.slug,
        title: project.title,
        description: project.shortDescription?.trim() || project.fullDescription?.trim().slice(0, 220) || "",
        category: project.category.trim() || "General",
        tags: project.tags,
        image: imageUrl ? {
          src: imageUrl,
          alt: project.coverMedia?.altText?.trim() || `${project.title} project preview`,
          optimized: project.coverMedia?.provider === MediaProvider.NEON,
        } : null,
        liveUrl: project.liveUrl,
        githubUrl: project.repositoryUrl,
        featured: project.featured,
        order: project.sortOrder,
        createdAt: project.createdAt.toISOString(),
      };
    });
    return { status: "success", projects: result };
  } catch {
    console.error("Published project data could not be loaded.");
    return { status: "error" };
  }
}

export async function getPublishedProjects(): Promise<Project[]> {
  const result = await getPublishedProjectsResult();
  return result.status === "success" ? result.projects : [];
}

const projectDetailSelect = {
  id: true,
  title: true,
  slug: true,
  category: true,
  shortDescription: true,
  fullDescription: true,
  liveUrl: true,
  repositoryUrl: true,
  tags: true,
  seoTitle: true,
  seoDescription: true,
  publishedAt: true,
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
} satisfies Prisma.ProjectSelect;

/** Returns only published project details and never exposes private storage keys. */
export async function getPublishedProjectBySlug(
  slug: string,
  db?: Pick<PrismaClient, "project">,
): Promise<PublishedProjectDetail | null> {
  if (!slug || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;

  const project = await (db ?? getDb()).project.findFirst({
    where: { slug, status: PublishStatus.PUBLISHED },
    select: projectDetailSelect,
  });
  if (!project) return null;

  const coverUrl = project.coverMedia ? mediaUrl(project.coverMedia, "public") : null;
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    category: project.category.trim() || "General",
    shortDescription: project.shortDescription?.trim() ?? "",
    fullDescription: project.fullDescription,
    liveUrl: project.liveUrl,
    repositoryUrl: project.repositoryUrl,
    tags: project.tags,
    seoTitle: project.seoTitle,
    seoDescription: project.seoDescription,
    publishedAt: project.publishedAt?.toISOString() ?? null,
    cover: coverUrl ? {
      src: coverUrl,
      alt: project.coverMedia?.altText?.trim() || `${project.title} project cover`,
      optimized: project.coverMedia?.provider === MediaProvider.NEON,
    } : null,
    gallery: project.galleryImages.flatMap((image) => {
      const src = mediaUrl({ id: image.mediaId, ...image.media }, "public");
      return src ? [{
        src,
        alt: image.altText?.trim() || `${project.title} project image`,
        optimized: image.media.provider === MediaProvider.NEON,
      }] : [];
    }),
  };
}

/** Adjacent projects follow the exact featured/order/date/id sequence used by the public listing. */
export async function getPublishedProjectNavigation(
  slug: string,
  db?: Pick<PrismaClient, "project">,
): Promise<ProjectNavigation> {
  const projects = await (db ?? getDb()).project.findMany({
    where: { status: PublishStatus.PUBLISHED },
    select: {
      title: true,
      slug: true,
      coverMedia: { select: { id: true, provider: true, secureUrl: true, altText: true } },
    },
    orderBy: publishedProjectOrder,
  });
  const currentIndex = projects.findIndex((project) => project.slug === slug);
  if (currentIndex < 0 || projects.length < 2) return { previous: null, next: null };

  const toNavigationItem = (project: (typeof projects)[number]): ProjectNavigationItem => {
    const imageUrl = project.coverMedia ? mediaUrl(project.coverMedia, "public") : null;
    return {
      title: project.title,
      slug: project.slug,
      image: imageUrl ? {
        src: imageUrl,
        alt: project.coverMedia?.altText?.trim() || `${project.title} project cover`,
        optimized: project.coverMedia?.provider === MediaProvider.NEON,
      } : null,
    };
  };
  const previousIndex = (currentIndex - 1 + projects.length) % projects.length;
  const nextIndex = (currentIndex + 1) % projects.length;
  return {
    previous: toNavigationItem(projects[previousIndex]),
    next: toNavigationItem(projects[nextIndex]),
  };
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
