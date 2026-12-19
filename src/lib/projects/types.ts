export type Project = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  image: { src: string; alt: string; optimized: boolean } | null;
  liveUrl: string | null;
  githubUrl: string | null;
  featured: boolean;
  order: number;
  createdAt: string;
};

export type PublishedProjectsResult =
  | { status: "success"; projects: Project[] }
  | { status: "error" };

export type ProjectDetailImage = {
  src: string;
  alt: string;
  optimized: boolean;
};

export type PublishedProjectDetail = {
  id: string;
  slug: string;
  title: string;
  category: string;
  shortDescription: string;
  fullDescription: string | null;
  tags: string[];
  liveUrl: string | null;
  repositoryUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  cover: ProjectDetailImage | null;
  gallery: ProjectDetailImage[];
};
