import type { Metadata } from "next";
import type { PublishedProjectDetail } from "@/lib/projects/types";

function absoluteHttpUrl(value: string, baseUrl?: URL): string | undefined {
  try {
    const url = new URL(value, baseUrl);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

export function createProjectMetadata(project: PublishedProjectDetail, siteUrl?: URL): Metadata {
  const title = project.seoTitle?.trim() || project.title;
  const description = project.seoDescription?.trim() || project.shortDescription;
  const canonicalPath = `/projects/${encodeURIComponent(project.slug)}`;
  const canonicalUrl = siteUrl ? new URL(canonicalPath, siteUrl).toString() : undefined;
  const coverUrl = project.cover ? absoluteHttpUrl(project.cover.src, siteUrl) : undefined;

  return {
    title,
    description,
    ...(canonicalUrl ? { alternates: { canonical: canonicalUrl } } : {}),
    robots: { index: true, follow: true },
    openGraph: {
      type: "article",
      title,
      description,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(coverUrl ? { images: [{ url: coverUrl, alt: project.cover?.alt ?? project.title }] } : {}),
    },
    twitter: {
      card: coverUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(coverUrl ? { images: [coverUrl] } : {}),
    },
  };
}
