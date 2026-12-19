import ProjectActions from "@/components/projects/details/ProjectActions";
import type { PublishedProjectDetail } from "@/lib/projects/types";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function InfoSidebar({ project }: { project: PublishedProjectDetail }) {
  const publishedDate = project.publishedAt ? new Date(project.publishedAt) : null;
  const publicationLabel = publishedDate && Number.isFinite(publishedDate.getTime())
    ? new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(publishedDate)
    : null;

  return <aside className={styles.infoSidebar} aria-labelledby="project-information">
    <h2 id="project-information">Project information</h2>
    <dl className={styles.infoList}>
      <div><dt>Category</dt><dd>{project.category}</dd></div>
      {publicationLabel && <div><dt>Published</dt><dd>{publicationLabel}</dd></div>}
      {project.tags.length > 0 && <div><dt>Technology stack</dt><dd>{project.tags.join(", ")}</dd></div>}
    </dl>
    <ProjectActions title={project.title} liveUrl={project.liveUrl} repositoryUrl={project.repositoryUrl} compact />
  </aside>;
}
