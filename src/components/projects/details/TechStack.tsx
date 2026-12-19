import ProjectSection from "@/components/projects/details/ProjectSection";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function TechStack({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return <ProjectSection id="project-technologies" eyebrow="Tools & technologies" title="Built with">
    <ul className={styles.techStack}>{tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
  </ProjectSection>;
}
