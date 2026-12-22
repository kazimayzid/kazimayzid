import { z } from "zod";

export const skillGroups = [
  { id: "frontend", title: "Frontend", subtitle: "What people see and use", kind: "main" },
  { id: "auth-security", title: "Auth and security", subtitle: "Checked and validated on the server", kind: "main" },
  { id: "backend", title: "Backend", subtitle: "Business logic and APIs", kind: "main" },
  { id: "data", title: "Data", subtitle: "Where application data lives", kind: "main" },
  { id: "ai-assisted", title: "AI-assisted development", subtitle: "AI supports every stage of development. I review and validate what ships.", kind: "support" },
  { id: "build-ship", title: "Build and ship", subtitle: "Tools I use to design, manage, and deploy applications.", kind: "support" },
] as const;

export type SkillGroupId = typeof skillGroups[number]["id"];

type SkillDefinition = {
  id: string;
  name: string;
  groupId: SkillGroupId;
  description: string;
  icon: string;
  aliases?: string[];
};

export const skillCatalog: readonly SkillDefinition[] = [
  { id: "html5", name: "HTML5", groupId: "frontend", description: "Structures accessible content and the document foundation of web interfaces.", icon: "code", aliases: ["Html", "HTML"] },
  { id: "css3", name: "CSS3", groupId: "frontend", description: "Styles responsive layouts, typography, and visual states in the browser.", icon: "palette", aliases: ["CSS"] },
  { id: "javascript", name: "JavaScript (ES6+)", groupId: "frontend", description: "Adds application behavior and interactivity to browser experiences.", icon: "code", aliases: ["Js", "JavaScript"] },
  { id: "typescript", name: "TypeScript", groupId: "frontend", description: "Adds static types that help make application code easier to validate and maintain.", icon: "braces" },
  { id: "react", name: "React.js", groupId: "frontend", description: "Builds interfaces from reusable components and state-driven rendering.", icon: "atom", aliases: ["React"] },
  { id: "nextjs-app-router", name: "Next.js (App Router)", groupId: "frontend", description: "Combines React routing, server rendering, and full-stack application features.", icon: "layers", aliases: ["NextJs", "Next.js", "Next.js App Router"] },
  { id: "tailwind-css", name: "Tailwind CSS", groupId: "frontend", description: "Composes responsive interface styles from utility classes.", icon: "wind", aliases: ["TailwindCss", "TailwindCSS"] },
  { id: "shadcn-ui", name: "shadcn/ui", groupId: "frontend", description: "Provides customizable accessible UI building blocks for React applications.", icon: "component" },
  { id: "redux", name: "Redux", groupId: "frontend", description: "Organizes shared application state with predictable updates.", icon: "boxes" },
  { id: "react-hook-form", name: "React Hook Form", groupId: "frontend", description: "Manages form state and validation with React hooks.", icon: "list-checks" },
  { id: "zod", name: "Zod", groupId: "frontend", description: "Validates data against schemas at runtime and can infer TypeScript types.", icon: "shield-check" },
  { id: "better-auth", name: "Better Auth", groupId: "auth-security", description: "Provides application authentication flows and session management.", icon: "key-round" },
  { id: "google-oauth", name: "Google OAuth", groupId: "auth-security", description: "Allows an application to authenticate users through Google's OAuth flow.", icon: "lock-keyhole" },
  { id: "rbac", name: "Role-Based Access Control", groupId: "auth-security", description: "Restricts application actions according to a user's assigned role.", icon: "users-round", aliases: ["RBAC"] },
  { id: "server-side-validation", name: "Server-side Validation", groupId: "auth-security", description: "Checks untrusted input on the server before application logic uses it.", icon: "shield-check" },
  { id: "nodejs", name: "Node.js", groupId: "backend", description: "Runs JavaScript server applications and backend tooling.", icon: "server", aliases: ["Nodejs", "Node"] },
  { id: "expressjs", name: "Express.js", groupId: "backend", description: "Builds HTTP routes and middleware for Node.js applications.", icon: "route", aliases: ["Expressjs", "Express"] },
  { id: "nextjs-server-actions", name: "Next.js Server Actions", groupId: "backend", description: "Runs server functions for application mutations and form workflows.", icon: "workflow" },
  { id: "nextjs-route-handlers", name: "Next.js Route Handlers", groupId: "backend", description: "Defines HTTP request handlers within a Next.js App Router application.", icon: "route" },
  { id: "restful-apis", name: "RESTful APIs", groupId: "backend", description: "Expose resources and operations through HTTP methods and representations.", icon: "webhook", aliases: ["REST APIs", "REST API"] },
  { id: "sql", name: "SQL", groupId: "data", description: "Queries and changes relational data using structured statements.", icon: "database" },
  { id: "postgres-neon", name: "PostgreSQL (Neon)", groupId: "data", description: "Stores relational application data in PostgreSQL hosted by Neon.", icon: "database", aliases: ["PostgreSQL", "Neon"] },
  { id: "prisma-orm", name: "Prisma ORM", groupId: "data", description: "Maps application models to database queries through a typed ORM client.", icon: "boxes", aliases: ["Prisma"] },
  { id: "mongodb", name: "MongoDB", groupId: "data", description: "Stores application documents in a flexible NoSQL database.", icon: "database", aliases: ["Mongodb"] },
  { id: "mongoose", name: "Mongoose", groupId: "data", description: "Defines MongoDB models and validation for Node.js applications.", icon: "boxes" },
  { id: "prompt-engineering", name: "Prompt Engineering", groupId: "ai-assisted", description: "Shapes instructions and context to guide useful AI-assisted development.", icon: "message-square-text" },
  { id: "claude", name: "Claude", groupId: "ai-assisted", description: "An AI assistant used to support research, implementation, and review.", icon: "sparkles" },
  { id: "chatgpt", name: "ChatGPT", groupId: "ai-assisted", description: "An AI assistant used to support exploration, coding, and debugging.", icon: "sparkles" },
  { id: "codex", name: "Codex", groupId: "ai-assisted", description: "An AI coding agent used to assist with repository-level development tasks.", icon: "terminal" },
  { id: "gemini", name: "Gemini", groupId: "ai-assisted", description: "An AI assistant used to support development research and problem solving.", icon: "sparkles" },
  { id: "ai-assisted-coding-debugging", name: "AI-assisted Coding and Debugging", groupId: "ai-assisted", description: "Uses AI assistance to explore implementations and investigate errors.", icon: "bug" },
  { id: "figma", name: "Figma", groupId: "build-ship", description: "Supports interface design, prototyping, and visual collaboration.", icon: "pen-tool" },
  { id: "git", name: "Git", groupId: "build-ship", description: "Tracks source changes and supports collaborative version control.", icon: "git-branch" },
  { id: "github", name: "GitHub", groupId: "build-ship", description: "Hosts Git repositories and supports code review and collaboration.", icon: "github" },
  { id: "vercel", name: "Vercel", groupId: "build-ship", description: "Deploys web applications and provides hosting workflows for frontend projects.", icon: "cloud" },
  { id: "docker", name: "Docker", groupId: "build-ship", description: "Packages applications and their runtime dependencies into containers.", icon: "container" },
  { id: "firebase", name: "Firebase", groupId: "build-ship", description: "Provides managed services and tooling used to build and deploy applications.", icon: "flame" },
];

export const skillIconIds = [...new Set(skillCatalog.map((skill) => skill.icon))];

const directRelationships: Record<string, string[]> = {
  figma: ["react", "tailwind-css", "shadcn-ui"],
  "nextjs-app-router": ["react", "nextjs-server-actions", "nextjs-route-handlers", "vercel"],
  react: ["redux", "react-hook-form"],
  html5: ["css3", "react"],
  css3: ["tailwind-css"],
  "tailwind-css": ["shadcn-ui"],
  "shadcn-ui": ["react"],
  redux: ["restful-apis"],
  "react-hook-form": ["zod", "nextjs-server-actions"],
  zod: ["server-side-validation", "typescript"],
  "server-side-validation": ["nextjs-server-actions", "nextjs-route-handlers", "expressjs"],
  "better-auth": ["google-oauth", "rbac", "nextjs-app-router"],
  rbac: ["nextjs-route-handlers", "nextjs-server-actions"],
  "nextjs-server-actions": ["prisma-orm"],
  "nextjs-route-handlers": ["restful-apis", "prisma-orm", "better-auth"],
  nodejs: ["expressjs", "nextjs-app-router"],
  expressjs: ["restful-apis", "mongoose"],
  "prisma-orm": ["postgres-neon", "typescript", "nextjs-server-actions", "nextjs-route-handlers"],
  "postgres-neon": ["sql"],
  mongoose: ["mongodb", "nodejs"],
  typescript: ["react", "nodejs"],
  javascript: ["react", "nodejs", "typescript"],
  git: ["github"],
  github: ["vercel"],
  docker: ["nodejs", "expressjs"],
  firebase: ["react"],
  "prompt-engineering": ["claude", "chatgpt", "codex", "gemini"],
  "ai-assisted-coding-debugging": ["claude", "chatgpt", "codex", "gemini"],
};

export function normalizeSkillName(name: string) {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const skill of skillCatalog) {
    if ([skill.name, ...(skill.aliases ?? [])].some((alias) => alias.toLowerCase().replace(/[^a-z0-9]/g, "") === normalized)) return skill.id;
  }
  return null;
}

export type SkillFlowItem = {
  id: string;
  name: string;
  description: string;
  icon: string;
  groupId: SkillGroupId;
  displayOrder: number;
  relatedSkillIds: string[];
};

export const skillRecordInputSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(220).nullable(),
  icon: z.string().trim().max(80).nullable(),
  proficiency: z.number().int().min(0).max(100).nullable(),
  featured: z.boolean(),
  sortOrder: z.number().int().min(-100000).max(100000),
  isVisible: z.boolean(),
});

export const skillRecordsUpdateSchema = z.object({
  skills: z.array(skillRecordInputSchema).max(500),
}).superRefine((value, context) => {
  const ids = value.skills.map((skill) => skill.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["skills"], message: "Each skill record can only be included once." });
  }
});

export function normalizeSkillFlow(rows: readonly {
  id: string; name: string; description: string | null; icon: string | null; sortOrder: number; isVisible: boolean;
}[]): SkillFlowItem[] {
  const selected = new Map<string, SkillFlowItem>();
  const catalogById = new Map(skillCatalog.map((item) => [item.id, item]));
  for (const row of rows) {
    if (!row.isVisible) continue;
    const id = normalizeSkillName(row.name);
    const definition = id ? catalogById.get(id) : undefined;
    if (!id || !definition || selected.has(id)) continue;
    selected.set(id, {
      id,
      name: definition.name,
      description: row.description?.trim() || definition.description,
      icon: row.icon && skillIconIds.includes(row.icon) ? row.icon : definition.icon,
      groupId: definition.groupId,
      displayOrder: row.sortOrder,
      relatedSkillIds: directRelationships[id] ?? [],
    });
  }

  const present = new Set(selected.keys());
  const result = [...selected.values()].map((item) => {
    const related = new Set([...item.relatedSkillIds, ...Object.entries(directRelationships)
      .filter(([, relatedIds]) => relatedIds.includes(item.id)).map(([source]) => source)]);
    return { ...item, relatedSkillIds: [...related].filter((id) => present.has(id)) };
  });
  const groupOrder = new Map(skillGroups.map((group, index) => [group.id, index]));
  return result.sort((a, b) => (groupOrder.get(a.groupId) ?? 99) - (groupOrder.get(b.groupId) ?? 99) || a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
}

export function getMissingSkillDefinitions(existingNames: readonly string[]) {
  const existingIds = new Set(existingNames.map(normalizeSkillName).filter((id): id is string => id !== null));
  return skillCatalog.filter((skill) => !existingIds.has(skill.id));
}
