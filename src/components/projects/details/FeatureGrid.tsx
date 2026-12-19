import type { PublishedProjectDetail } from "@/lib/projects/types";
import ProjectSection from "@/components/projects/details/ProjectSection";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function FeatureGrid({ features }: { features: PublishedProjectDetail["features"] }) {
  if (!features?.length) return null;
  return <ProjectSection id="project-features" eyebrow="What it offers" title="Key features">
    <ul className={styles.featureGrid}>{features.map((feature) => <li key={feature.title}>
      <h3>{feature.title}</h3><p>{feature.description}</p>
    </li>)}</ul>
  </ProjectSection>;
}
