import Container from "@/components/container/Container";
import styles from "@/components/projects/Projects.module.css";
import NetworkBackground from "@/components/projects/NetworkBackground";

export default function ProjectsLoading() {
  return (
    <section id="projects" className={`portfolio-section projects-section ${styles.section}`} aria-busy="true" aria-label="Loading selected projects">
      <NetworkBackground className={styles.networkCanvas} colorRgb="159 192 238" lightColorRgb="65 107 156" />
      <div className={styles.contentLayer}><Container>
        <div className="section-heading">
          <span className="section-kicker">Selected work</span>
          <h2 className="section-title">Projects</h2>
          <p className="section-subtitle">A selection of recent work and experiments.</p>
        </div>
        <div className={styles.loadingGrid} aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => <div className={styles.loadingCard} key={index}><span /><span /><span /></div>)}
        </div>
        <span className="sr-only" role="status">Loading projects</span>
      </Container></div>
    </section>
  );
}
