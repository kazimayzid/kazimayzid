import { buildEmailUrl, publicContactConfig } from "@/data/public-contact";
import styles from "./ServicesSection.module.css";

export default function ServicesCta() {
  const emailUrl = buildEmailUrl(publicContactConfig.emailAddress);
  return <aside className={styles.cta} aria-labelledby="services-cta-title">
    <div>
      <h3 id="services-cta-title">Let's work together.</h3>
      <p>Have a project in mind? I'd love to hear from you.</p>
    </div>
    <div className={styles.ctaActions}>
      <a className="glass-button glass-button-primary" href="#contact">Discuss a project</a>
      {emailUrl && <a className="glass-button glass-button-secondary" href={emailUrl}>Email me</a>}
    </div>
  </aside>;
}
