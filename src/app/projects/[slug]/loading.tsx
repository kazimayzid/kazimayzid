import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectDetailsLoading() {
  return <div className={styles.article} role="status" aria-busy="true" aria-label="Loading project details">
    <div className={styles.skeletonBack} aria-hidden="true" />
    <div className={styles.skeletonHero}><span /><span /><span /></div>
    <div className={styles.skeletonMedia} />
    <div className={styles.skeletonBody}><span /><span /></div>
  </div>;
}
