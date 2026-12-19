import type { PublishedProjectDetail } from "@/lib/projects/types";

const recognizedLanguages = new Set([
  "javascript", "typescript", "python", "java", "kotlin", "swift", "go", "golang", "rust", "php", "ruby", "c", "c++", "c#", "dart", "elixir", "scala",
]);

function safeHttpUrl(value: string | null | undefined, baseUrl?: URL): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, baseUrl);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

export function createProjectStructuredData(project: PublishedProjectDetail, siteUrl?: URL) {
  const canonicalUrl = siteUrl ? safeHttpUrl(`/projects/${encodeURIComponent(project.slug)}`, siteUrl) : undefined;
  const imageUrl = safeHttpUrl(project.cover?.src, siteUrl);
  const repositoryUrl = safeHttpUrl(project.repositoryUrl);
  const languages = project.tags.filter((tag) => recognizedLanguages.has(tag.trim().toLocaleLowerCase()));
  const isSoftwareSource = Boolean(repositoryUrl || languages.length > 0);

  return {
    "@context": "https://schema.org",
    "@type": isSoftwareSource ? "SoftwareSourceCode" : "CreativeWork",
    name: project.title,
    ...(project.shortDescription ? { description: project.shortDescription } : {}),
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    ...(languages.length > 0 ? { programmingLanguage: languages } : {}),
    ...(repositoryUrl ? { codeRepository: repositoryUrl } : {}),
    ...(project.publishedAt ? { datePublished: project.publishedAt } : {}),
  };
}

export function serializeProjectStructuredData(data: ReturnType<typeof createProjectStructuredData>): string {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (character) => ({
    "<": "\\u003c",
    ">": "\\u003e",
    "&": "\\u0026",
    "\u2028": "\\u2028",
    "\u2029": "\\u2029",
  })[character] ?? character);
}
