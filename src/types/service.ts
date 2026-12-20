export type ServiceTier = "core" | "supporting";

export type ServiceProject = {
  name: string;
  liveUrl?: string;
  repoUrl?: string;
  note?: string;
};

export type Service = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  icon: string;
  tier: ServiceTier;
  featured: boolean;
  visible: boolean;
  order: number;
  detail: {
    offer: string;
    problems: string[];
    deliverables: string[];
    projects: ServiceProject[];
    technologies: string[];
  };
};

export type AdminService = Service & {
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  updatedAt: string;
};
