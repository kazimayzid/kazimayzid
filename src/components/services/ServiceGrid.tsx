"use client";

import type { Service } from "@/types/service";
import ServiceCard from "./ServiceCard";
import styles from "./ServicesSection.module.css";

export default function ServiceGrid({ services, onExplore }: { services: readonly Service[]; onExplore: (service: Service, trigger: HTMLButtonElement) => void }) {
  return <ul className={styles.serviceGrid} aria-label="Core services">
    {services.map((service) => <li key={service.id}>
      <ServiceCard service={service} onExplore={onExplore} />
    </li>)}
  </ul>;
}
