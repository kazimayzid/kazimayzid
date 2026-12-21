"use client";

import Link from "next/link";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectDetailsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className={`${styles.article} ${styles.pageState}`} role="alert" aria-labelledby="project-error-title">
    <p className={styles.sectionKicker}>Something went wrong</p>
    <h1 id="project-error-title">This project could not load</h1>
    <p>Please try again, or return to the project collection.</p>
    <div className={styles.stateActions}>
      <button type="button" className={styles.backButton} onClick={reset}>Try again</button>
      <Link href="/projects" className={styles.backButton}>Back to Projects</Link>
    </div>
  </section>;
}
