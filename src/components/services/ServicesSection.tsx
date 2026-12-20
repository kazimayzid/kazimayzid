import { getServices } from "@/lib/services";
import type { Service } from "@/types/service";
import ServicesCta from "./ServicesCta";
import ServicesInteractive from "./ServicesInteractive";
import styles from "./ServicesSection.module.css";

export default async function ServicesSection() {
  let services: Service[] = [];
  let loadError = false;
  try {
    services = await getServices();
  } catch {
    loadError = true;
    console.error("Published service data could not be loaded.");
  }

  return <section id="services" className="portfolio-section" aria-labelledby="services-title">
    <header className="section-heading">
      <span className="section-kicker">My Services</span>
      <h2 id="services-title" className="section-title">What I do</h2>
      <p className="section-subtitle">Review the available services and open a core service for details.</p>
    </header>
    {loadError
      ? <p className={styles.emptyState} role="alert">Services are temporarily unavailable.</p>
      : <ServicesInteractive services={services} />}
    <ServicesCta />
  </section>;
}
