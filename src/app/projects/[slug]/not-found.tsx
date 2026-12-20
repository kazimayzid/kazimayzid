import Link from "next/link";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import styles from "@/components/projects/ProjectDetails.module.css";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";

export default function ProjectNotFound() {
  return <PublicLenisRoot>
    <PublicScrollProgress />
    <main className={`portfolio-site ${styles.site}`}>
      <PublicHudBackground />
      <div className={`portfolio-content ${styles.content}`}>
        <Navbar />
        <section className={`${styles.article} ${styles.pageState}`} aria-labelledby="project-not-found-title">
          <p className={styles.sectionKicker}>Project not found</p>
          <h1 id="project-not-found-title">This project is unavailable</h1>
          <p>It may have moved, or it is not currently available.</p>
          <Link href="/projects" className={styles.backButton}>Back to Projects</Link>
        </section>
        <Footer />
      </div>
    </main>
    <NavigationPageReady />
  </PublicLenisRoot>;
}
