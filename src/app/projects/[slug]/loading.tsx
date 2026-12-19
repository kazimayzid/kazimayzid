import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectDetailsLoading() {
  return <PublicLenisRoot>
    <PublicScrollProgress />
    <main className={`portfolio-site ${styles.site}`}>
      <PublicHudBackground />
      <div className={`portfolio-content ${styles.content}`}>
        <Navbar />
        <div className={styles.article} role="status" aria-busy="true" aria-label="Loading project details">
          <div className={styles.skeletonBack} aria-hidden="true" />
          <div className={styles.skeletonHero}><span /><span /><span /></div>
          <div className={styles.skeletonMedia} />
          <div className={styles.skeletonBody}><span /><span /></div>
        </div>
        <Footer />
      </div>
    </main>
  </PublicLenisRoot>;
}
