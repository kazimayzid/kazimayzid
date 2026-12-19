import type { ReactNode } from "react";
import styles from "@/components/projects/ProjectDetails.module.css";

type Props = { id: string; eyebrow?: string; title: string; children: ReactNode; className?: string };

export default function ProjectSection({ id, eyebrow, title, children, className = "" }: Props) {
  return <section className={`${styles.projectSection} ${className}`} aria-labelledby={id}>
    {eyebrow && <p className={styles.sectionKicker}>{eyebrow}</p>}
    <h2 id={id}>{title}</h2>
    {children}
  </section>;
}
