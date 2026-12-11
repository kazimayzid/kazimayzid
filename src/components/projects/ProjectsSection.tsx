import { getPublishedProjectsResult } from "@/server/project-data";
import Projects from "@/components/projects/Projects";

export default async function ProjectsSection() {
  const result = await getPublishedProjectsResult();
  return <Projects result={result} />;
}
