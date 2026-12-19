import Link from "next/link";
import type { ProjectNavigation } from "@/lib/projects/types";
import ProjectMediaImage from "@/components/projects/details/ProjectMediaImage";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectPager({ navigation }: { navigation: ProjectNavigation }) {
  if (!navigation.previous && !navigation.next) return null;
  return <nav className={styles.projectPager} aria-label="More published projects">
    {navigation.previous ? <Link href={`/projects/${encodeURIComponent(navigation.previous.slug)}`} rel="prev" className={`${styles.pagerCard} ${styles.pagerPrevious}`}>
      <span className={styles.pagerDirection}>← Previous project</span>
      {navigation.previous.image && <span className={styles.pagerImage}><ProjectMediaImage image={navigation.previous.image} title={navigation.previous.title} className={styles.image} sizes="160px" /></span>}
      <span className={styles.pagerTitle}>{navigation.previous.title}</span>
    </Link> : <span />}
    {navigation.next ? <Link href={`/projects/${encodeURIComponent(navigation.next.slug)}`} rel="next" className={`${styles.pagerCard} ${styles.pagerNext}`}>
      <span className={styles.pagerDirection}>Next project →</span>
      {navigation.next.image && <span className={styles.pagerImage}><ProjectMediaImage image={navigation.next.image} title={navigation.next.title} className={styles.image} sizes="160px" /></span>}
      <span className={styles.pagerTitle}>{navigation.next.title}</span>
    </Link> : <span />}
  </nav>;
}
