import type { PublishedProjectDetail } from "@/lib/projects/types";
import ProjectActions from "@/components/projects/details/ProjectActions";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectHero({ project }: { project: PublishedProjectDetail }) {
  return <header className={styles.hero}>
    <p className={styles.category}>{project.category}</p>
    <h1 className={styles.title}>{project.title}</h1>
    {project.shortDescription && <p className={styles.summary}>{project.shortDescription}</p>}
    {project.tags.length > 0 && <ul className={styles.heroTags} aria-label="Project technologies">
      {project.tags.map((tag) => <li key={tag}>{tag}</li>)}
    </ul>}
    <ProjectActions title={project.title} liveUrl={project.liveUrl} repositoryUrl={project.repositoryUrl} />
  </header>;
}
