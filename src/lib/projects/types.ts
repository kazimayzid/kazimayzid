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
