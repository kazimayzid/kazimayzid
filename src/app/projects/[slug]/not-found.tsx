import Link from "next/link";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectNotFound() {
  return <section className={`${styles.article} ${styles.pageState}`} aria-labelledby="project-not-found-title">
    <p className={styles.sectionKicker}>Project not found</p>
    <h1 id="project-not-found-title">This project is unavailable</h1>
    <p>It may have moved, or it is not currently available.</p>
    <Link href="/projects" className={styles.backButton}>Back to Projects</Link>
  </section>;
}
