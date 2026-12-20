import type { Service } from "@/types/service";
import styles from "./ServicesSection.module.css";

export default function SupportingStrip({ services }: { services: readonly Service[] }) {
  if (!services.length) return null;
  return <section className={styles.serviceSupporting} aria-labelledby="supporting-services-title">
    <h3 id="supporting-services-title" className="section-kicker">Supporting services</h3>
    <ul className={styles.serviceSupportingList}>
      {services.map((service) => <li className="glass-tag" key={service.id}>{service.title}</li>)}
    </ul>
  </section>;
}
